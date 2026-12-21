// MEDIA_TRASH_WORKSPACE_V1
import MediaTrash from "./components/management/MediaTrash";

// MEDIA_MANAGEMENT_WORKSPACE_V1
import MediaManagement from "./components/management/MediaManagement";

import {
    lazy as lazyAcademy,
    Suspense as AcademySuspense
} from "react";

// FTA_LESSON_FACTORY_WORKSPACE_V1
const LessonFactory = lazyAcademy(()=>import("./components/academy/LessonFactory"));

const AcademyProductionStudio = lazyAcademy(
    ()=>import(
        "./components/academy/AcademyProductionStudio"
    )
);

// ACADEMY_PRODUCTION_WORKSPACE_V1

// IMAGE_DESIGN_WORKSPACE_V1
import {
    lazy as lazyWorkspace,
    Suspense as WorkspaceSuspense
} from "react";

const ImageStudioWorkspace=lazyWorkspace(
    ()=>import("./components/ImageStudioWorkspace")
);

// APP_IMAGE_LAZY_LOADING_V1
import ProfessionalEditor from "./components/ProfessionalEditor";
import { useEffect, useState } from 'react'
import {
  LayoutDashboard,
  Download,
  Clapperboard,
  AudioLines,
  Image,
  Repeat2,
  Minimize2,
  GraduationCap,
  FolderOpen,
  Settings,
  ArrowUpRight,
  ShieldCheck,
  Activity,
  Film,
  Menu,
  X,
} from 'lucide-react'

import { mediaAPI, studioAuthAPI } from './services/api'
import StudioLogin from './components/auth/StudioLogin.jsx'
import './App.css'
import CreativeWorkspace from './components/CreativeWorkspace'

const modules = [
  { id: 'trash', name: 'Storage & Trash',
    icon: FolderOpen, description: 'Recover and remove stored media.' },

  { id: 'management', name: 'Media Management',
    icon: FolderOpen, description: 'Manage stored media and records.' },

  { id: 'dashboard', name: 'Overview', icon: LayoutDashboard },
  { id: 'downloader', name: 'Media Downloader', icon: Download, description: 'Import authorized online media.' },
  { id: 'editor', name: 'Video Editor', icon: Clapperboard, description: 'Trim, cut and transform videos.' },
  { id: 'audio', name: 'Audio Studio', icon: AudioLines, description: 'Extract and convert audio.' },
  { id: 'image', name: 'Image Studio', icon: Image, description: 'Create professional visual assets.' },
  { id: 'converter', name: 'Media Converter', icon: Repeat2, description: 'Convert between media formats.' },
  { id: 'compressor', name: 'Media Compressor', icon: Minimize2, description: 'Optimize media file sizes.' },
  { id: 'academy', name: 'Academy Studio', icon: GraduationCap, description: 'Produce branded educational videos.' },
  { id: 'lesson-factory', name: 'Lesson Factory', icon: GraduationCap, description: 'Generate and review complete Academy lessons.' },
  { id: 'exports', name: 'Export Manager',
            icon: Download, description: 'Manage completed media exports.' },
  { id: 'library', name: 'Media Library', icon: FolderOpen, description: 'Manage your creative assets.' },
]

function formatSize(bytes) {
  return `${(Number(bytes || 0) / 1048576).toFixed(2)} MB`
}

export default function App() {

  const [page, setPage] = useState('dashboard')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [sessionLoading, setSessionLoading] = useState(true)
  const [administrator, setAdministrator] = useState(null)
  const [connected, setConnected] = useState(false)
  const [health, setHealth] = useState(null)
  const [assets, setAssets] = useState([])
  const [exports, setExports] = useState([])
  const [downloads, setDownloads] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [source, setSource] = useState('')
  const [quality, setQuality] = useState('1080')
  const [format, setFormat] = useState('mp4')
  const [evidence, setEvidence] = useState('')
  const [authorized, setAuthorized] = useState(false)

  async function refresh(shouldApply) {
    const results = await Promise.all([
      mediaAPI.assets(),
      mediaAPI.exports(),
      mediaAPI.downloads(),
    ])

    if (typeof shouldApply === 'function' && !shouldApply()) return

    setError(old => old === 'Unable to refresh media records.' ? '' : old)
    setAssets(results[0].data)
    setExports(results[1].data)
    setDownloads(results[2].data)
  }


  async function connect(user) {

    const response = await mediaAPI.health();

    await refresh();

    setAdministrator(user);
    setHealth(response.data);
    setConnected(true);
    setError('');
  }

  useEffect(() => {

    let active = true;

    studioAuthAPI.session()
      .then(async response => {

        if (active) {
          await connect(response.data.user);
        }

      })
      .catch(() => {

        if (active) setConnected(false);

      })
      .finally(() => {

        if (active) setSessionLoading(false);

      });

    return () => {
      active = false;
    };

  }, []);

  async function disconnect() {

    try {

      await studioAuthAPI.logout();

      setConnected(false);
      setAdministrator(null);
      setAssets([]);
      setExports([]);
      setDownloads([]);
      setHealth(null);
      setPage('dashboard');

    } catch {

      setError(
        'Logout failed. Please retry before leaving.'
      );

    }
  }


  useEffect(() => {
    if (!connected) return

    let active = true
    let pending = false

    const interval = setInterval(async () => {
      if (!active || pending) return
      pending = true

      try {
        await refresh(() => active)
      } catch (err) {
        if (!active) return

        const status = err.response?.status

        if (status === 401 || status === 403) {
          active = false
          clearInterval(interval)

          setConnected(false)
          setAdministrator(null)
          setHealth(null)
          setAssets([])
          setExports([])
          setDownloads([])
          setPage('dashboard')
          setError('Session expired. Sign in again.')
        } else {
          setError(old => old || 'Unable to refresh media records.')
        }
      } finally {
        pending = false
      }
    }, 3000)

    return () => {
      active = false
      clearInterval(interval)
    }
  }, [connected])

  async function submitDownload(event) {
    event.preventDefault()
    setError('')
    setBusy(true)

    try {
      await mediaAPI.download({
        source_url: source,
        quality,
        output_format: format,
        authorization_confirmed: authorized,
        authorization_evidence: evidence,
      })

      setSource('')
      setEvidence('')
      setAuthorized(false)

      await refresh()
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        'Unable to submit download.'
      )
    } finally {
      setBusy(false)
    }
  }

  function navigate(id) {
    setPage(id)
    setMobileMenu(false)
  }

  const current = modules.find(item => item.id === page)


  if (sessionLoading) {

    return (
      <div style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: '#101d35',
        color: '#d5b36a'
      }}>
        Restoring secure workspace...
      </div>
    );
  }

  if (!connected) {

    return (
      <StudioLogin onAuthenticated={connect}/>
    );
  }

  return (
    <div className="studio">

      <aside className={`sidebar ${mobileMenu ? 'open' : ''}`}>

        <div className="brand">
          <div className="brand-icon">
            <Clapperboard size={25} />
          </div>
          <div>
            <strong>AB TECH</strong>
            <small>MEDIA STUDIO</small>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav>
          {modules.map(({ id, name, icon: Icon }) => (
            <button
              key={id}
              className={page === id ? 'nav active' : 'nav'}
              onClick={() => navigate(id)}
            >
              <Icon size={19} />
              <span>{name}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <ShieldCheck size={19} />
          <div>
            <strong>Private workspace</strong>
            <small>Administrator access</small>
          </div>
        </div>

      </aside>

      <main className="main">

        <header className="topbar">
          <button
            className="mobile-toggle"
            onClick={() => setMobileMenu(!mobileMenu)}
          >
            {mobileMenu ? <X /> : <Menu />}
          </button>

          <span>Workspace / {current.name}</span>

          <div className="topbar-right">
            <span className={`connection ${connected ? 'online' : ''}`}>
              {connected ? 'Connected' : 'Disconnected'}
            </span>

            <button
              className="icon-button"
              onClick={disconnect}
              title="Sign out of Media Studio"
            >
              <Settings size={19} />
            </button>

            <div className="avatar">AB</div>
          </div>
        </header>

        <section className="content">

          {error && <div className="error">{error}</div>}

          {!connected ? (

            
            sessionLoading ? (
              <div className="panel">
                Restoring your secure session...
              </div>
            ) : (
              <StudioLogin onAuthenticated={connect}/>
            )


          ) : page === 'dashboard' ? (

            <>
              <div className="hero">
                <span className="eyebrow">PROFESSIONAL CREATIVE SUITE</span>
                <h1>Your creative workspace.</h1>
                <p>Download. Create. Transform.</p>
                <button
                  className="primary"
                  onClick={() => navigate('downloader')}
                >
                  <Download size={18} /> Import media
                </button>
              </div>

              <div className="stats">
                <div className="panel">
                  <small>Media assets</small>
                  <strong>{assets.length}</strong>
                </div>

                <div className="panel">
                  <small>Completed exports</small>
                  <strong>
                    {exports.filter(x => x.status === 'completed').length}
                  </strong>
                </div>

                <div className="panel">
                  <small>Download jobs</small>
                  <strong>{downloads.length}</strong>
                </div>

                <div className="panel">
                  <small>Processing worker</small>
                  <strong className="status-value">
                    {health?.worker_verified ? 'Online' : 'Unverified'}
                  </strong>
                </div>
              </div>

              <h2>Creative tools</h2>

              <div className="module-grid">
                {modules.slice(1).map(({ id, name, icon: Icon, description }) => (
                  <button
                    key={id}
                    className="module-card"
                    onClick={() => navigate(id)}
                  >
                    <div className="module-icon"><Icon size={25} /></div>
                    <h3>{name}</h3>
                    <p>{description}</p>
                    <span>Open workspace <ArrowUpRight size={15} /></span>
                  </button>
                ))}
              </div>
            </>

          
    
    ) : page === 'trash' ? (

        <MediaTrash refresh={refresh}/>

    ) : page === 'management' ? (

        <MediaManagement refresh={refresh}/>

    ) : page === 'downloader' ? (

            <>
              <h1>Media Downloader</h1>
              <p className="muted">Import authorized media from approved providers.</p>

              <form className="panel download-form" onSubmit={submitDownload}>

                <h2>Import media</h2>

                <label>Media URL</label>

                <input
                  type="url"
                  placeholder="https://approved-provider.com/video.mp4"
                  value={source}
                  onChange={e => setSource(e.target.value)}
                  required
                />

                <div className="form-grid">
                  <div>
                    <label>Output format</label>
                    <select value={format} onChange={e => setFormat(e.target.value)}>
                      {['mp4', 'mp3', 'wav', 'm4a', 'flac'].map(item => (
                        <option key={item} value={item}>{item.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label>Maximum video height</label>
                    <select
                      value={quality}
                      disabled={format !== 'mp4'}
                      onChange={e => setQuality(e.target.value)}
                    >
                      {['360', '480', '720', '1080', '2160'].map(item => (
                        <option key={item} value={item}>{item}p</option>
                      ))}
                    </select>
                  </div>
                </div>

                <label>Authorization or license information</label>

                <textarea
                  value={evidence}
                  onChange={e => setEvidence(e.target.value)}
                  placeholder="Describe your permission to download and modify this media."
                  required
                  minLength={5}
                />

                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={authorized}
                    onChange={e => setAuthorized(e.target.checked)}
                    required
                  />
                  I have permission to download and modify this media.
                </label>

                <button className="primary" disabled={busy || !authorized}>
                  <Download size={18} />
                  {busy ? 'Submitting...' : 'Import media'}
                </button>

              </form>

              <h2>Download manager</h2>

              {downloads.length === 0 && (
                <div className="panel muted">No download jobs yet.</div>
              )}

              {downloads.map(job => (
                <div className="panel job" key={job.id}>
                  <Film className="gold" />
                  <div className="job-body">
                    <strong>{job.title}</strong>
                    <small>
                      {job.output_format.toUpperCase()} · {job.status}
                    </small>
                    <progress max="100" value={job.progress} />
                    {job.error_message && <p>{job.error_message}</p>}
                  </div>
                  <strong>{Math.round(job.progress)}%</strong>
                </div>
              ))}
            </>

          
           ) : page === 'image' ? (

        /* PROFESSIONAL_IMAGE_WORKSPACE_V1 */

        <WorkspaceSuspense fallback={
            <div className="panel">
                Loading Professional Image Studio...
            </div>
        }>
            <ImageStudioWorkspace
                assets={assets}
                refresh={refresh}
                navigate={navigate}
            />
        </WorkspaceSuspense>

    ) : page === "lesson-factory" ? (
        <AcademySuspense fallback={<div className="panel">Loading Lesson Factory…</div>}>
            <LessonFactory navigate={navigate}/>
        </AcademySuspense>
    ) : page === "academy" ? (

        <AcademySuspense fallback={
            <div className="panel">
                Loading Academy Production Studio...
            </div>
        }>
            <AcademyProductionStudio
                assets={assets}
                exports={exports}
                refresh={refresh}
                navigate={navigate}
            />
        </AcademySuspense>

    ) : ['library', 'editor', 'audio', 'converter',
               'compressor', 'academy', 'exports'].includes(page) ? (

            page === "editor" ? (
        <ProfessionalEditor
            assets={assets}
            refresh={refresh}
            navigate={navigate}
        />
    ) : (
        <CreativeWorkspace
              page={page}
              assets={assets}
              exports={exports}
              refresh={refresh}
              navigate={navigate}
            />
    )

          ) : (

            <div className="panel empty-state">
              <Activity size={40} className="gold" />
              <h1>{current.name}</h1>
              <p>{current.description}</p>
              <p>This workspace is awaiting its interactive controls.</p>
            </div>

          )}

        </section>
      </main>
    </div>
  )
}

// PERMANENT_STUDIO_LOGIN_V1
