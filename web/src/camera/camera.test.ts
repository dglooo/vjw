import { expect, test, vi } from 'vitest'
import { cameraConstraints } from './camera'

vi.mock('../gl/engine', () => ({}))

test.each([
  ['DJI OsmoAction6', 1920, 1080],
  ['Osmo Action 6 (USB)', 1920, 1080],
  ['OsmoAction6Pro', 1920, 1080],
  ['Osmo Action 60', 1280, 720],
  ['FaceTime HD Camera', 1280, 720],
  ['', 1280, 720],
])('prefers the appropriate camera mode for %j', (label, width, height) => {
  expect(cameraConstraints('selected-camera', label)).toEqual({
    deviceId: { exact: 'selected-camera' },
    width: { ideal: width },
    height: { ideal: height },
    frameRate: { ideal: 30 },
  })
})
