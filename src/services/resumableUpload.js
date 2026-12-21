const CHUNK_SIZE = 2 * 1024 * 1024

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms))

const hex = bytes =>
  Array.from(new Uint8Array(bytes))
    .map(value => value.toString(16).padStart(2, '0'))
    .join('')

async function fingerprint(file, signal, notify) {
  const hashes = new Uint8Array(
    Math.ceil(file.size / CHUNK_SIZE) * 32
  )

  let index = 0

  for (let offset = 0; offset < file.size; offset += CHUNK_SIZE) {
    signal?.throwIfAborted()

    const buffer = await file.slice(
      offset, offset + CHUNK_SIZE
    ).arrayBuffer()

    const digest = await crypto.subtle.digest('SHA-256', buffer)

    hashes.set(new Uint8Array(digest), index * 32)
    index++

    notify?.('Preparing secure file fingerprint…')
  }

  return hex(await crypto.subtle.digest('SHA-256', hashes))
}

export async function resumableUpload(
  api, file, authorized, onProgress, options = {}
) {
  const { signal, onStatus, onSession } = options

  const notify = text => onStatus?.(text)

  if (!authorized) {
    throw new Error('Confirm permission to use this media.')
  }

  const account = await api.get('auth/session/', { signal })

  const owner = account.data.user?.id ||
    account.data.user?.email

  if (!owner) {
    throw new Error('Unable to identify your administrator session.')
  }

  const hash = await fingerprint(file, signal, notify)

  const storageKey = `abmedia:upload:${owner}:${hash}`

  let id = localStorage.getItem(storageKey)

  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(storageKey, id)
  }

  const endpoint = `assets/resumable/${id}/`

  onSession?.({ id, endpoint, storageKey })

  async function send(data) {
    let attempt = 0

    while (true) {
      signal?.throwIfAborted()

      try {
        const response = await api.post(endpoint, data, {
          timeout: 180000,
          signal,
        })

        return response

      } catch (error) {
        signal?.throwIfAborted()

        const code = error.response?.status

        const retryable = !code ||
          [408, 429, 500, 502, 503, 504].includes(code)

        if (!retryable) throw error

        attempt++

        const delay = Math.min(
          30000, 1000 * 2 ** Math.min(attempt, 5)
        )

        notify(
          `Connection interrupted. Retrying in ${delay / 1000}s. ` +
          'Confirmed upload progress is saved.'
        )

        await sleep(delay)
      }
    }
  }

  let response = await send({
    action: 'initialize',
    filename: file.name,
    size: file.size,
    fingerprint: hash,
    authorized: true,
  })

  response = await send({ action: 'status' })

  let received = response.data.received || 0

  onProgress?.(Math.floor(received / file.size * 100))

  while (
    response.data.status !== 'completed' &&
    received < file.size
  ) {
    signal?.throwIfAborted()

    const data = new FormData()

    data.append('action', 'chunk')
    data.append('offset', String(received))

    data.append(
      'chunk',
      file.slice(received, received + CHUNK_SIZE),
      'chunk.bin'
    )

    notify(
      `${(received / 1048576).toFixed(1)} MB of ` +
      `${(file.size / 1048576).toFixed(1)} MB confirmed`
    )

    response = await send(data)

    const next = Number(response.data.received)

    if (!Number.isFinite(next) || next <= received) {
      throw new Error('Invalid upload progress response.')
    }

    received = next

    onProgress?.(
      Math.min(100, Math.floor(received / file.size * 100))
    )
  }

  notify('Verifying and registering your media…')

  if (response.data.status !== 'completed') {
    response = await send({ action: 'complete' })
  }

  if (!response.data.asset?.id) {
    throw new Error('Media registration was not confirmed.')
  }

  localStorage.removeItem(storageKey)

  onProgress?.(100)
  notify('Media imported successfully.')

  return { ...response, data: response.data.asset }
}
