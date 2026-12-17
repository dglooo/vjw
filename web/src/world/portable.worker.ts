import { codec, type Bundle } from './portable'

self.onmessage = async ({ data }: MessageEvent<Blob | Bundle>) => {
  try {
    self.postMessage({ result: await codec(data) })
  } catch (error) {
    self.postMessage({ error: (error as Error).message })
  }
}
