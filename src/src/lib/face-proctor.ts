'use client';

// ============================================================
// Face Proctor — Client-side proctoring engine using MediaPipe
// All face processing runs locally. No face data is sent to server.
// ============================================================

import {
  FaceDetector,
  FaceLandmarker,
  FilesetResolver,
  type FaceDetectorResult,
  type FaceLandmarkerResult,
} from '@mediapipe/tasks-vision';

// ---- Thresholds ----
const SIMILARITY_PASS = 0.92;      // cosine similarity >= 0.92 → match
const SIMILARITY_REVERIFY = 0.80;  // 0.80–0.92 → ask re-verify
// below 0.80 → violation

const ENROLLMENT_CONFIDENCE = 0.9; // MediaPipe face detection confidence required for enrollment
const MONITOR_CONFIDENCE = 0.5;    // lower threshold for ongoing monitoring

export interface Violation {
  timestamp: string;
  type: 'FACE_MISMATCH' | 'NO_FACE' | 'MULTIPLE_FACES' | 'TAB_SWITCH' | 'BLOCKED_KEY' | 'RIGHT_CLICK' | 'REVERIFY_FAIL' | 'REVERIFY_TIMEOUT';
  severity: 'WARNING' | 'CRITICAL';
}

export type ViolationCallback = (violation: Violation) => void;

// ---- Landmark Normalization Utilities ----

/** Extract a flat array of [x, y, z] from MediaPipe landmarks and normalize */
function extractNormalizedLandmarks(landmarks: { x: number; y: number; z: number }[]): Float32Array {
  // Use nose tip (landmark 1) as center, inter-eye distance for scale
  const nose = landmarks[1];
  const leftEye = landmarks[33];  // left eye inner corner
  const rightEye = landmarks[263]; // right eye inner corner

  const eyeDist = Math.sqrt(
    (leftEye.x - rightEye.x) ** 2 +
    (leftEye.y - rightEye.y) ** 2 +
    (leftEye.z - rightEye.z) ** 2
  );

  const scale = eyeDist > 0.001 ? eyeDist : 1;

  // Use a subset of structurally stable landmarks (avoid mouth/eyebrows which change with expression)
  // These are: face contour, eye corners, nose bridge, nose tip, cheekbones
  const stableIndices = [
    // Face contour (jawline) — 17 landmarks
    10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400,
    // Eye corners — 4 landmarks
    33, 133, 263, 362,
    // Nose bridge + tip — 6 landmarks
    1, 2, 98, 327, 168, 5,
    // Cheekbones — 4 landmarks
    116, 345, 234, 454,
    // Forehead — 3 landmarks
    10, 151, 9,
    // Chin — 2 landmarks
    152, 175,
  ];

  // Deduplicate indices
  const uniqueIndices = [...new Set(stableIndices)];

  const result = new Float32Array(uniqueIndices.length * 3);

  for (let i = 0; i < uniqueIndices.length; i++) {
    const idx = uniqueIndices[i];
    const lm = landmarks[idx];
    result[i * 3] = (lm.x - nose.x) / scale;
    result[i * 3 + 1] = (lm.y - nose.y) / scale;
    result[i * 3 + 2] = (lm.z - nose.z) / scale;
  }

  return result;
}

/** Cosine similarity between two Float32Arrays */
function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) return 0;

  let dot = 0;
  let magA = 0;
  let magB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }

  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom > 0 ? dot / denom : 0;
}

/** Average multiple landmark descriptors */
function averageDescriptors(descriptors: Float32Array[]): Float32Array {
  if (descriptors.length === 0) return new Float32Array(0);
  const len = descriptors[0].length;
  const avg = new Float32Array(len);

  for (const d of descriptors) {
    for (let i = 0; i < len; i++) {
      avg[i] += d[i] / descriptors.length;
    }
  }
  return avg;
}

export class FaceProctor {
  violations: Violation[] = [];
  private referenceDescriptor: Float32Array | null = null;
  private videoElement: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private monitorInterval: ReturnType<typeof setInterval> | null = null;
  private noFaceTimer: ReturnType<typeof setTimeout> | null = null;
  private noFaceStart: number = 0;
  private modelsLoaded = false;

  private faceDetector: FaceDetector | null = null;
  private faceLandmarker: FaceLandmarker | null = null;

  onViolation: ViolationCallback = () => {};

  get violationCount(): number {
    return this.violations.length;
  }

  // ----------------------------------------------------------
  // 1. Load MediaPipe models
  // ----------------------------------------------------------
  async loadModels(): Promise<void> {
    if (this.modelsLoaded) return;

    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
    );

    this.faceDetector = await FaceDetector.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      minDetectionConfidence: MONITOR_CONFIDENCE,
    });

    this.faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numFaces: 3, // detect up to 3 to catch multiple faces
      minFaceDetectionConfidence: MONITOR_CONFIDENCE,
      minTrackingConfidence: 0.5,
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: false,
    });

    this.modelsLoaded = true;
  }

  // ----------------------------------------------------------
  // 2. Start camera (mobile-optimized)
  // ----------------------------------------------------------
  async startCamera(): Promise<MediaStream> {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      return this.stream;
    } catch (err) {
      // Fallback: try without constraints
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
        return this.stream;
      } catch {
        throw new Error('Camera access denied or unavailable');
      }
    }
  }

  // Retry camera (for "Camera not working?" button)
  async retryCamera(): Promise<MediaStream> {
    // Stop existing stream
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    return this.startCamera();
  }

  // Attach video element for frame capture
  setVideoElement(video: HTMLVideoElement) {
    this.videoElement = video;
  }

  // ----------------------------------------------------------
  // 3. Face Detection — runs MediaPipe on current video frame
  // ----------------------------------------------------------
  private detectFaces(): FaceDetectorResult | null {
    if (!this.videoElement || !this.faceDetector) return null;
    if (this.videoElement.readyState < 2) return null; // HAVE_CURRENT_DATA

    try {
      return this.faceDetector.detectForVideo(this.videoElement, performance.now());
    } catch {
      return null;
    }
  }

  private getLandmarks(): FaceLandmarkerResult | null {
    if (!this.videoElement || !this.faceLandmarker) return null;
    if (this.videoElement.readyState < 2) return null;

    try {
      return this.faceLandmarker.detectForVideo(this.videoElement, performance.now());
    } catch {
      return null;
    }
  }

  // ----------------------------------------------------------
  // 4. Face Enrollment — capture 3 frames, build reference descriptor
  // ----------------------------------------------------------
  async enrollFace(examId: string, onProgress?: (frame: number) => void): Promise<boolean> {
    if (!this.videoElement || !this.modelsLoaded) return false;

    const descriptors: Float32Array[] = [];
    let retries = 0;
    const maxRetries = 15; // max total attempts

    for (let i = 0; i < 3 && retries < maxRetries; ) {
      // Wait between frames for varied micro-angles
      await this.delay(700);

      const detections = this.detectFaces();

      if (!detections || detections.detections.length === 0) {
        retries++;
        continue;
      }

      // Check confidence is high enough for enrollment
      const bestDetection = detections.detections[0];
      const confidence = bestDetection.categories?.[0]?.score ?? 0;

      if (confidence < ENROLLMENT_CONFIDENCE) {
        retries++;
        continue;
      }

      // Get landmarks
      const landmarkResult = this.getLandmarks();
      if (!landmarkResult || landmarkResult.faceLandmarks.length === 0) {
        retries++;
        continue;
      }

      const landmarks = landmarkResult.faceLandmarks[0];
      if (landmarks.length < 400) {
        retries++;
        continue;
      }

      const descriptor = extractNormalizedLandmarks(landmarks);
      descriptors.push(descriptor);
      i++;
      onProgress?.(i);
    }

    if (descriptors.length < 2) return false;

    // Build average descriptor from all captured frames
    this.referenceDescriptor = averageDescriptors(descriptors);

    // Save to sessionStorage
    try {
      sessionStorage.setItem(
        `proctor_ref_${examId}`,
        JSON.stringify(Array.from(this.referenceDescriptor))
      );
    } catch {
      // sessionStorage may be full — continue anyway, we have it in memory
    }

    return true;
  }

  // Load previously saved reference (if page refreshes mid-exam)
  loadReference(examId: string): boolean {
    try {
      const stored = sessionStorage.getItem(`proctor_ref_${examId}`);
      if (stored) {
        this.referenceDescriptor = new Float32Array(JSON.parse(stored));
        return true;
      }
    } catch {}
    return false;
  }

  // ----------------------------------------------------------
  // 5. Silent Monitoring — runs every 30 seconds
  // ----------------------------------------------------------
  async startMonitoring(): Promise<void> {
    if (this.monitorInterval) return;

    this.monitorInterval = setInterval(async () => {
      await this.checkFrame();
    }, 30000);

    // Also do an initial check
    await this.checkFrame();
  }

  stopMonitoring(): void {
    if (this.monitorInterval) {
      clearInterval(this.monitorInterval);
      this.monitorInterval = null;
    }
    if (this.noFaceTimer) {
      clearTimeout(this.noFaceTimer);
      this.noFaceTimer = null;
    }
  }

  private async checkFrame(): Promise<void> {
    if (!this.videoElement || !this.referenceDescriptor || !this.modelsLoaded) return;

    try {
      const detections = this.detectFaces();

      if (!detections) return;

      // --- Multiple faces ---
      if (detections.detections.length > 1) {
        this.logViolation('MULTIPLE_FACES', 'CRITICAL');
        this.noFaceStart = 0;
        return;
      }

      // --- No face detected ---
      if (detections.detections.length === 0) {
        if (this.noFaceStart === 0) {
          this.noFaceStart = Date.now();
        } else if (Date.now() - this.noFaceStart > 10000) {
          this.logViolation('NO_FACE', 'WARNING');
          this.noFaceStart = Date.now(); // reset so we don't spam
        }
        return;
      }

      // --- Single face — compare against reference ---
      this.noFaceStart = 0;

      const landmarkResult = this.getLandmarks();
      if (!landmarkResult || landmarkResult.faceLandmarks.length === 0) return;

      const landmarks = landmarkResult.faceLandmarks[0];
      if (landmarks.length < 400) return;

      const currentDescriptor = extractNormalizedLandmarks(landmarks);
      const similarity = cosineSimilarity(currentDescriptor, this.referenceDescriptor);

      if (similarity < SIMILARITY_REVERIFY) {
        // Below re-verify threshold → violation
        this.logViolation('FACE_MISMATCH', 'CRITICAL');
      } else if (similarity < SIMILARITY_PASS) {
        // In the re-verify zone → warning
        this.logViolation('FACE_MISMATCH', 'WARNING');
      }
      // else: similarity >= SIMILARITY_PASS → OK, no violation
    } catch {
      // Detection error — skip this cycle
    }
  }

  // ----------------------------------------------------------
  // 6. Hard Re-Verify — returns true if face matches
  // ----------------------------------------------------------
  async hardReVerify(): Promise<boolean> {
    if (!this.videoElement || !this.referenceDescriptor || !this.modelsLoaded) return false;

    try {
      const detections = this.detectFaces();
      if (!detections || detections.detections.length !== 1) return false;

      const landmarkResult = this.getLandmarks();
      if (!landmarkResult || landmarkResult.faceLandmarks.length === 0) return false;

      const landmarks = landmarkResult.faceLandmarks[0];
      if (landmarks.length < 400) return false;

      const currentDescriptor = extractNormalizedLandmarks(landmarks);
      const similarity = cosineSimilarity(currentDescriptor, this.referenceDescriptor);

      return similarity >= SIMILARITY_REVERIFY; // more lenient for manual re-verify
    } catch {
      return false;
    }
  }

  // ----------------------------------------------------------
  // 7. Violation management
  // ----------------------------------------------------------
  logViolation(type: Violation['type'], severity: Violation['severity']): void {
    const violation: Violation = {
      timestamp: new Date().toISOString(),
      type,
      severity,
    };
    this.violations.push(violation);
    this.onViolation(violation);
  }

  getViolationSummary(): { flagged: boolean; violations: Violation[] } {
    return {
      flagged: this.violations.length >= 3,
      violations: [...this.violations],
    };
  }

  // ----------------------------------------------------------
  // 8. Cleanup
  // ----------------------------------------------------------
  destroy(): void {
    this.stopMonitoring();
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    this.videoElement = null;
    this.referenceDescriptor = null;

    // Close MediaPipe instances
    try {
      this.faceDetector?.close();
      this.faceLandmarker?.close();
    } catch {}
    this.faceDetector = null;
    this.faceLandmarker = null;
  }

  // ----------------------------------------------------------
  // Utility
  // ----------------------------------------------------------
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
