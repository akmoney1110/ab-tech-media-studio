import { useEffect, useState, useRef } from 'react'
import {
  Upload, Download, Film, Scissors,
  Play, Pause, Clapperboard, CheckCircle2,
  LoaderCircle, Clock, GraduationCap
} from 'lucide-react'

import api, { mediaAPI } from '../services/api'

const size = bytes =>
  `${(Number(bytes || 0) / 1048576).toFixed(2)} MB`

function time(seconds) {
  const value = Math.max(0, Number(seconds) || 0)
  const minutes = Math.floor(value / 60)
  const remainder = Math.floor(value % 60)
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
}

function errorMessage(error) {
  const data = error.response?.data

  if (typeof data?.detail === 'string') return data.detail

  if (data && typeof data === 'object') {
    return Object.entries(data)
      .map(([key, value]) => `${key}: ${String(value)}`)
      .join(' | ')
  }

  return error.message || 'Unable to complete operation.'
}

async function saveFile(path, filename) {
  const response = await mediaAPI.file(path)
  const url = URL.createObjectURL(response.data)

  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()

  setTimeout(() => window.setTimeout(() => URL.revokeObjectURL(url), 60000), 30000)
}

export default function CreativeWorkspace({
  page, assets, exports, refresh, navigate
}) {
  // RESUMABLE_IMPORT_INTERFACE_V2
  const player = useRef(null)
  const uploadController = useRef(null)
  const uploadSession = useRef(null)
  const [uploadStatus, setUploadStatus] = useState('')
  const [uploadPaused, setUploadPaused] = useState(false)

  useEffect(() => {
    return () => uploadController.current?.abort()
  }, [])

  const [assetId, setAssetId] = useState('')
  const [file, setFile] = useState(null)
  const [authorized, setAuthorized] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [preview, setPreview] = useState('')
  const [previewLoading, setPreviewLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [operation, setOperation] = useState('trim')
  const [start, setStart] = useState(0)
  const [end, setEnd] = useState(0)
  const [format, setFormat] = useState('mp4')
  const [profile, setProfile] = useState('balanced')
  const [resolution, setResolution] = useState('720')
  const [title, setTitle] = useState('What Is a Computer?')
  const [organization, setOrganization] =
    useState('FIRST TECH ACADEMY')
  const [subtitle, setSubtitle] =
    useState('Form 1 · Term 1 · Lesson 1')
  const [closingTitle, setClosingTitle] =
    useState('Lesson Complete')
  const [closingSubtitle, setClosingSubtitle] =
    useState('Continue to your practical')
  const [introDuration, setIntroDuration] = useState(5)
  const [outroDuration, setOutroDuration] = useState(5)

  const videoOnly = ['editor', 'compressor', 'academy'].includes(page)

  const eligibleAssets = assets.filter(asset =>
    videoOnly
      ? asset.asset_type === 'video'
      : ['video', 'audio'].includes(asset.asset_type)
  )

  const selected = eligibleAssets.find(
    asset => asset.id === assetId
  ) || eligibleAssets[0]

  const selectedId = selected?.id
  const duration = Number(selected?.duration || 0)
  const fileUrl = selected?.file_url
  const assetType = selected?.asset_type

  useEffect(() => {
    setStart(0)
    setEnd(duration)
    setPosition(0)
    setPlaying(false)
  }, [selectedId, duration])

  useEffect(() => {
    let cancelled = false
    let objectUrl = ''

    setPreview('')
    setPreviewLoading(false)

    if (!fileUrl || page === 'library') return

    setPreviewLoading(true)

    mediaAPI.file(fileUrl)
      .then(response => {
        if (cancelled) return

        const extension = String(
          response.headers?.['content-disposition'] || ''
        ).toLowerCase()

        const detectedType = [
          ['.m4a', 'audio/mp4'],
          ['.mp3', 'audio/mpeg'],
          ['.wav', 'audio/wav'],
          ['.flac', 'audio/flac'],
          ['.webm', assetType === 'audio'
            ? 'audio/webm' : 'video/webm'],
          ['.mov', 'video/quicktime'],
          ['.mp4', assetType === 'audio'
            ? 'audio/mp4' : 'video/mp4'],
        ].find(([ext]) => extension.includes(ext))?.[1]

        const serverType = String(
          response.headers?.['content-type'] || ''
        ).split(';')[0]

        const blob = new Blob([response.data], {
          type: detectedType ||
            (serverType !== 'application/octet-stream'
              ? serverType : '') ||
            (assetType === 'audio'
              ? 'audio/mp4' : 'video/mp4')
        })

        objectUrl = URL.createObjectURL(blob)
        setPreview(objectUrl)
      })
      .catch(error => {
        if (!cancelled) setError(errorMessage(error))
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false)
      })

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [fileUrl, assetType, page])

  async function upload(event) {
    event.preventDefault()

    if (!file || !authorized || uploadController.current) return

    const form = event.currentTarget
    const controller = new AbortController()

    uploadController.current = controller

    setBusy(true)
    setUploadPaused(false)
    setError('')
    setMessage('')
    setUploadStatus('Checking saved upload progress…')

    try {
      const response = await mediaAPI.upload(
        file,
        authorized,
        setUploadProgress,
        {
          signal: controller.signal,
          onStatus: setUploadStatus,
          onSession: session => {
            uploadSession.current = session
          }
        }
      )

      setAssetId(response.data.id)
      setFile(null)
      setAuthorized(false)
      setMessage('Media imported successfully.')
      setUploadStatus('Import complete.')
      uploadSession.current = null
      form.reset()

      try {
        await refresh()
      } catch {
        setUploadStatus('Imported. Refresh the library to view it.')
      }

    } catch (error) {
      if (controller.signal.aborted) {
        setUploadPaused(true)
        setUploadStatus('Upload paused. Confirmed progress is saved.')
      } else {
        setError(errorMessage(error))
        setUploadStatus('Import interrupted. Select Resume to retry.')
        setUploadPaused(true)
      }
    } finally {
      uploadController.current = null
      setBusy(false)
    }
  }

  async function cancelImport() {
    if (busy) return

    if (!window.confirm('Cancel this unfinished media import?')) return

    const session = uploadSession.current

    try {
      if (session) {
        const response = await api.post(
          session.endpoint,
          { action: 'cancel' }
        )

        localStorage.removeItem(session.storageKey)

        if (response.data.status === 'completed') {
          setMessage('This media was already imported.')
          await refresh()
        }
      }

      uploadSession.current = null
      setUploadProgress(0)
      setUploadPaused(false)
      setUploadStatus('Import cancelled.')
      setError('')
    } catch (error) {
      setError(errorMessage(error))
    }
  }

  async function download(path, filename) {
    setError('')
    try {
      await saveFile(path, filename)
    } catch (error) {
      setError(errorMessage(error))
    }
  }

  function seek(value) {
    if (player.current) {
      player.current.currentTime = Number(value)
    }
    setPosition(Number(value))
  }

  async function togglePlayback() {
    if (!player.current) return

    try {
      if (player.current.paused) {
        await player.current.play()
      } else {
        player.current.pause()
      }
    } catch (error) {
      setError(errorMessage(error))
    }
  }

  async function process(event) {
    event.preventDefault()

    if (!selected) return

    setBusy(true)
    setError('')
    setMessage('')

    const config = {
      asset_id: selected.id,
      operation,
    }

    if (page === 'editor') {
      config.start = Number(start)
      config.end = Number(end)
    }

    if (page === 'audio' || page === 'converter') {
      config.operation = 'convert'
      config.output_format =
        page === 'audio' && !['mp3', 'wav', 'm4a', 'flac'].includes(format)
          ? 'mp3'
          : format
    }

    if (page === 'compressor') {
      config.operation = 'compress'
      config.profile = profile
      config.resolution = resolution
    }

    if (page === 'academy') {
      config.operation = 'brand'
      Object.assign(config, {
        title,
        organization,
        subtitle,
        closing_title: closingTitle,
        closing_subtitle: closingSubtitle,
        intro_duration: Number(introDuration),
        outro_duration: Number(outroDuration),
      })
    }

    try {
      await mediaAPI.process(config)
      setMessage('Processing started. Track your export below.')
      await refresh()
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  const headings = {
    library: 'Media Library',
    editor: 'Video Editor',
    audio: 'Audio Studio',
    converter: 'Media Converter',
    compressor: 'Media Compressor',
    academy: 'Academy Studio',
    exports: 'Export Manager',
  }

  return (
    <div className="creative-workspace">

      <div className="workspace-heading">
        <div>
          <span className="eyebrow">AB TECH CREATIVE SUITE</span>
          <h1>{headings[page]}</h1>
          <p className="muted">
            Your private professional media workspace.
          </p>
        </div>
        <button className="secondary-button"
          onClick={() => navigate('library')}>
          <Upload size={17}/> Import media
        </button>
      </div>

      {error && <div className="error">{error}</div>}
      {message && <div className="success-message">{message}</div>}

      {page === 'library' ? (
        <>
          <form className="panel upload-zone" onSubmit={upload}>
            <Upload size={32} className="gold"/>
            <h2>Import your media</h2>
            <p className="muted">
              MP4, MOV, WEBM, MP3, WAV, M4A or FLAC.
            </p>

            <input type="file"
              accept=".mp4,.mov,.webm,.mp3,.wav,.m4a,.flac"
              disabled={busy || uploadPaused}
              onChange={e => {
                setFile(e.target.files[0])
                setUploadProgress(0)
                setUploadStatus('')
              }}
              required
            />

            <label className="checkbox-row">
              <input type="checkbox"
                checked={authorized}
                disabled={busy}
                onChange={e => setAuthorized(e.target.checked)}
                required
              />
              I have permission to use and modify this file.
            </label>

            {(busy || uploadPaused || uploadProgress > 0) && (
              <div className="resilient-upload-progress">
                <div className="resilient-upload-heading">
                  <strong>{file?.name || 'Media import'}</strong>
                  <strong>{uploadProgress}%</strong>
                </div>

                <progress max="100" value={uploadProgress}/>

                <p role="status" aria-live="polite">
                  {uploadStatus}
                </p>

                <small>
                  Confirmed chunks are saved on the server.
                  You can resume after reconnecting.
                </small>
              </div>
            )}

            {busy && (
              <button type="button"
                className="secondary-button"
                onClick={() => uploadController.current?.abort()}>
                <Pause size={17}/> Pause upload
              </button>
            )}

            {uploadPaused && !busy && (
              <button type="button"
                className="secondary-button"
                onClick={cancelImport}>
                Cancel import
              </button>
            )}

            <button className="primary"
              disabled={busy || !file || !authorized}>
              <Upload size={17}/>
              {busy
                ? `Importing ${uploadProgress}%`
                : uploadPaused ? 'Resume import' : 'Import file'}
            </button>
          </form>

          <h2>Your media assets</h2>

          <div className="asset-grid">
            {assets.map(asset => (
              <div className="panel asset-card" key={asset.id}>
                <div className="asset-art">
                  <Film size={42}/>
                  <span>{time(asset.duration)}</span>
                </div>

                <h3>{asset.title}</h3>
                <p className="muted">
                  {asset.asset_type} · {size(asset.file_size)}
                </p>

                <div className="asset-actions">
                  <button className="primary" onClick={() => {
                    setAssetId(asset.id)
                    navigate(asset.asset_type === 'video'
                      ? 'editor' : 'audio')
                  }}>
                    Open
                  </button>

                  <button className="secondary-button"
                    onClick={() => download(
                      asset.file_url,
                      asset.original_filename
                    )}>
                    <Download size={17}/>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {!assets.length && (
            <div className="panel muted">No media imported yet.</div>
          )}
        </>
      ) : page !== 'exports' ? (
        <>
          <div className="editor-grid">
            <div className="panel preview-panel">

              <div className="panel-heading">
                <strong>Source preview</strong>
                <span className="muted">
                  {selected?.width || 0} × {selected?.height || 0}
                </span>
              </div>

              <div className="preview-screen">
                {previewLoading ? (
                  <LoaderCircle className="spin" size={35}/>
                ) : preview ? (
                  assetType === 'audio' ? (
                    <audio ref={player} src={preview} controls
                      onTimeUpdate={e => setPosition(e.target.currentTime)}
                    />
                  ) : (
                    <video ref={player} src={preview} controls
                      onPlay={() => setPlaying(true)}
                      onPause={() => setPlaying(false)}
                      onTimeUpdate={e => setPosition(e.target.currentTime)}
                    />
                  )
                ) : (
                  <div className="muted">Select a media asset</div>
                )}
              </div>

              <div className="playback-bar">
                <button className="secondary-button"
                  onClick={togglePlayback} disabled={!preview}>
                  {playing ? <Pause size={17}/> : <Play size={17}/>}
                </button>

                <span>{time(position)} / {time(duration)}</span>

                <input type="range" min="0"
                  max={duration || 1} step="0.1"
                  value={position}
                  onChange={e => seek(e.target.value)}
                />
              </div>

              {page === 'editor' && selected && (
                <div className="timeline">
                  <span className="eyebrow">VIDEO TIMELINE</span>

                  <div className="timeline-track">
                    <div className="timeline-selection" style={{
                      left: `${duration ? start / duration * 100 : 0}%`,
                      width: `${duration ? Math.max(0, end-start) / duration * 100 : 0}%`,
                    }}>
                      <Film size={18}/>
                      <span>{operation === 'trim'
                        ? 'Keep selection'
                        : 'Remove selection'}</span>
                    </div>

                    <div className="timeline-playhead" style={{
                      left: `${duration ? position / duration * 100 : 0}%`
                    }}/>
                  </div>

                  <div className="timeline-times">
                    <span>00:00</span>
                    <span>{time(duration / 2)}</span>
                    <span>{time(duration)}</span>
                  </div>
                </div>
              )}
            </div>

            <form className="panel processing-panel" onSubmit={process}>
              <h2>Processing settings</h2>

              <label>Media asset</label>
              <select value={selectedId || ''}
                onChange={e => setAssetId(e.target.value)}
                required>
                {!eligibleAssets.length && (
                  <option value="">No compatible media</option>
                )}
                {eligibleAssets.map(asset => (
                  <option key={asset.id} value={asset.id}>
                    {asset.title}
                  </option>
                ))}
              </select>

              {page === 'editor' && (
                <>
                  <label>Editing operation</label>
                  <select value={operation}
                    onChange={e => setOperation(e.target.value)}>
                    <option value="trim">Trim — keep selection</option>
                    <option value="cut">Cut — remove selection</option>
                  </select>

                  <label>Start time (seconds)</label>
                  <input type="number" min="0" max={duration}
                    step="0.01" value={start}
                    onChange={e => setStart(Number(e.target.value))}
                    required/>

                  <button type="button" className="secondary-button"
                    onClick={() => setStart(position)}>
                    Set from playhead
                  </button>

                  <label>End time (seconds)</label>
                  <input type="number" min="0" max={duration}
                    step="0.01" value={end}
                    onChange={e => setEnd(Number(e.target.value))}
                    required/>

                  <button type="button" className="secondary-button"
                    onClick={() => setEnd(position)}>
                    Set from playhead
                  </button>

                  <p className="muted">
                    Selection: {Math.max(0, end-start).toFixed(2)} seconds
                  </p>
                </>
              )}

              {['audio', 'converter'].includes(page) && (
                <>
                  <label>Output format</label>
                  <select
                    value={page === 'audio' && !['mp3','wav','m4a','flac'].includes(format)
                      ? 'mp3' : format}
                    onChange={e => setFormat(e.target.value)}>
                    {(page === 'audio' || assetType === 'audio'
                      ? ['mp3','wav','m4a','flac']
                      : ['mp4','mov','webm','mp3','wav','m4a','flac']
                    ).map(item => (
                      <option key={item} value={item}>
                        {item.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </>
              )}

              {page === 'compressor' && (
                <>
                  <label>Compression quality</label>
                  <select value={profile}
                    onChange={e => setProfile(e.target.value)}>
                    {['premium','high','balanced','small','maximum']
                      .map(item => (
                        <option key={item}>{item}</option>
                      ))}
                  </select>

                  <label>Maximum resolution</label>
                  <select value={resolution}
                    onChange={e => setResolution(e.target.value)}>
                    {['360','480','720','1080'].map(item => (
                      <option key={item} value={item}>{item}p</option>
                    ))}
                  </select>
                </>
              )}

              {page === 'academy' && (
                <>
                  <label>Organization</label>
                  <input value={organization}
                    onChange={e => setOrganization(e.target.value)}/>

                  <label>Opening title</label>
                  <input value={title}
                    onChange={e => setTitle(e.target.value)}/>

                  <label>Opening subtitle</label>
                  <input value={subtitle}
                    onChange={e => setSubtitle(e.target.value)}/>

                  <label>Opening duration</label>
                  <input type="number" min="1" max="30"
                    value={introDuration}
                    onChange={e => setIntroDuration(e.target.value)}/>

                  <label>Closing title</label>
                  <input value={closingTitle}
                    onChange={e => setClosingTitle(e.target.value)}/>

                  <label>Closing subtitle</label>
                  <input value={closingSubtitle}
                    onChange={e => setClosingSubtitle(e.target.value)}/>

                  <label>Closing duration</label>
                  <input type="number" min="1" max="30"
                    value={outroDuration}
                    onChange={e => setOutroDuration(e.target.value)}/>

                  <div className="academy-preview">
                    <GraduationCap size={30}/>
                    <small>{organization}</small>
                    <h3>{title}</h3>
                    <p>{subtitle}</p>
                    <small>Education. simplified.</small>
                  </div>
                </>
              )}

              <button className="primary render-button"
                disabled={busy || !selected ||
                  (page === 'editor' && end <= start)}>
                {busy
                  ? <LoaderCircle className="spin" size={18}/>
                  : <Clapperboard size={18}/>}
                {busy ? 'Submitting...' : 'Process and export'}
              </button>
            </form>
          </div>
        </>
      ) : null}

      <div className="export-section">
        <h2>Export manager</h2>

        {!exports.length && (
          <div className="panel muted">No exports yet.</div>
        )}

        {exports.map(job => (
          <div className="panel job" key={job.id}>
            {job.status === 'completed'
              ? <CheckCircle2 className="gold"/>
              : <Clock className="gold"/>}

            <div className="job-body">
              <strong>{job.title || 'Media export'}</strong>
              <small>
                {job.output_format?.toUpperCase()} · {job.status}
                {job.output_size ? ` · ${size(job.output_size)}` : ''}
              </small>

              <progress max="100" value={job.progress || 0}/>

              {job.error_message && <p>{job.error_message}</p>}
            </div>

            <strong>{Math.round(job.progress || 0)}%</strong>

            {job.status === 'completed' && job.download_url && (
              <button className="secondary-button"
                onClick={() => download(
                  job.download_url,
                  `AB-Media-${job.id}.${job.output_format}`
                )}>
                <Download size={18}/>
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
