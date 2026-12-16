// postinstall (plan_camera S0.2, design D7): self-host MediaPipe so the page touches localhost only.
// The WASM comes from the installed @mediapipe/tasks-vision (fs.cpSync). The Selfie landscape model is
// committed under public/models/ (S1.2a, K-12); the downloads are PoseLandmarker lite (the K6
// runner-up, design § Ruling §5) from MediaPipe's storage, the URL the pose-landmarker docs page lists, and the points
// arm's Hand + Face landmarkers (plan_camera_tracking S3.1, RG1) from the URLs their docs pages list (Hugging Face; the
// same bytes as MediaPipe's storage, SHA-256 equal on 2026-12-16).
import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

// [file, url]
const MODELS = [
  [
    'pose_landmarker_lite.task',
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task',
  ],
  ['hand_landmarker.task', 'https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full/resolve/main/hand_landmarker.task'],
  ['face_landmarker.task', 'https://huggingface.co/litert-community/MediaPipe-FaceLandmarker/resolve/main/face_landmarker.task'],
]

const wasm = join(root, 'node_modules/@mediapipe/tasks-vision/wasm')
if (!existsSync(wasm)) throw new Error('models.mjs: @mediapipe/tasks-vision not installed — run npm install first')
cpSync(wasm, join(root, 'public/mediapipe'), { recursive: true })

const dir = join(root, 'public/models')
mkdirSync(dir, { recursive: true })
for (const [file, url] of MODELS) {
  const dest = join(dir, file)
  if (existsSync(dest)) {
    console.log(`models.mjs: ${file} already present, skipping the download`)
    continue
  }
  const res = await fetch(url)
  if (!res.ok) throw new Error(`models.mjs: GET ${url} → ${res.status}`)
  writeFileSync(dest, Buffer.from(await res.arrayBuffer()))
  console.log(`models.mjs: downloaded ${file} (${statSync(dest).size} B)`)
}
