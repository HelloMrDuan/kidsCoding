/**
 * OPS-059 Edge TTS provider (offline batch only).
 *
 * The generator talks to this adapter, never to a provider SDK in product code.
 * To switch to Azure/CosyVoice later, implement the same `generate` interface
 * and pass `--provider=<name>`; the manifest and player do not change.
 */
import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

export const edgeProviderInfo = {
  id: 'edge',
  engine: 'Microsoft Edge Read Aloud (edge-tts 7.3.1)',
  generatorVersion: 'ops-059-v1',
  /**
   * Internal acceptance only until the service/voice licence is confirmed.
   * This flag is copied into the manifest and must stay false for production.
   */
  productionApproved: false,
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => { stdout += chunk })
    child.stderr.on('data', (chunk) => { stderr += chunk })
    child.on('error', reject)
    child.on('close', (code) => {
      if (code === 0) resolve({ stdout, stderr })
      else reject(new Error(`${command} exited ${code}: ${stderr.trim() || stdout.trim()}`))
    })
  })
}

export function createEdgeProvider(env = process.env) {
  const python = env.OPS059_PYTHON || env.EDGE_TTS_PYTHON || 'python'
  // Optional outbound proxy for restricted networks; no effect when unset.
  const proxy = env.OPS059_PROXY || ''
  return {
    ...edgeProviderInfo,
    async generate({ text, voice, rate, pitch }, outputPath) {
      await mkdir(path.dirname(outputPath), { recursive: true })
      const args = [
        '-m',
        'edge_tts',
        '--voice', voice,
        `--rate=${rate}`,
        `--pitch=${pitch}`,
        '--volume=+0%',
        '--text', text,
        '--write-media', outputPath,
        '--no-progress',
      ]
      if (proxy) args.push('--proxy', proxy)
      await run(python, args)
    },
  }
}

export const providers = {
  edge: createEdgeProvider,
}
