import {useEffect, useState} from "react";
import {
    Trash2, RotateCcw, RefreshCw,
    ShieldCheck, HardDrive, FolderOpen
} from "lucide-react";
import api from "../../services/api";
import "./MediaManagement.css";

export default function MediaTrash({refresh}) {
    const [tab,setTab] = useState("library");
    const [items,setItems] = useState([]);
    const [selected,setSelected] = useState([]);
    const [search,setSearch] = useState("");
    const [busy,setBusy] = useState(false);
    const [message,setMessage] = useState("");
    const [pending,setPending] = useState(null);

    async function load() {
        setBusy(true);
        setSelected([]);

        try {
            const response = await api.get(
                tab === "trash" ? "trash/" : "management/",
                {params:{category:"assets"}}
            );

            setItems(
                response.data.items.filter(
                    item => !item.trashed_at || tab === "trash"
                )
            );
        } catch(error) {
            setMessage(
                error.response?.data?.detail ||
                "Unable to load media."
            );
        } finally {
            setBusy(false);
        }
    }

    useEffect(() => {
        setPending(null);
        setMessage("");
        setItems([]);
        load();
    },[tab]);

    const visible = items.filter(item =>
        `${item.title} ${item.asset_type}`
        .toLowerCase().includes(search.toLowerCase())
    );

    const size = items.reduce(
        (total,item) => total + Number(item.size || 0),0
    );

    function prepare(action,ids) {
        setPending({action,ids});
    }

    async function execute() {
        if (!pending) return;

        setBusy(true);

        try {
            const response = await api.post("trash/",{
                action:pending.action,
                ids:pending.ids,
                confirm:true
            });

            setPending(null);
            await load();
            await refresh?.();
            setMessage(response.data.detail);

        } catch(error) {
            setMessage(
                error.response?.data?.detail ||
                "Media operation failed."
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="mm-centre">
            <div className="mm-hero">
                <small>AB TECH MEDIA STUDIO</small>
                <h1>Media Storage & Trash</h1>
                <p>Manage, recover and remove stored creative assets.</p>
            </div>

            <div className="mm-stats">
                <article>
                    <small>Listed files</small>
                    <strong>{items.length}</strong>
                </article>
                <article>
                    <small><HardDrive size={15}/> Listed storage</small>
                    <strong>{(size/1048576).toFixed(2)} MB</strong>
                </article>
                <article>
                    <small>Selected files</small>
                    <strong>{selected.length}</strong>
                </article>
            </div>

            <div className="mm-tabs">
                <button
                    disabled={busy}
                    className={tab==="library"?"active":""}
                    onClick={()=>setTab("library")}>
                    <FolderOpen size={18}/> Media Library
                </button>
                <button
                    disabled={busy}
                    className={tab==="trash"?"active":""}
                    onClick={()=>setTab("trash")}>
                    <Trash2 size={18}/> Trash
                </button>
            </div>

            <div className="mm-panel">
                <div className="mm-toolbar">
                    <div className="mm-search">
                        <input
                            placeholder="Search media..."
                            value={search}
                            onChange={e=>setSearch(e.target.value)}
                        />
                    </div>

                    <button disabled={busy} onClick={load}>
                        <RefreshCw size={16}/> Refresh
                    </button>

                    <button disabled={busy}
                        onClick={()=>setSelected(
                            visible.slice(0,100).map(x=>x.id)
                        )}>
                        Select all
                    </button>

                    <button disabled={busy}
                        onClick={()=>setSelected([])}>
                        Clear
                    </button>

                    {tab==="trash" && (
                        <button
                            disabled={busy || !selected.length}
                            onClick={()=>prepare("restore",selected)}>
                            <RotateCcw size={16}/> Restore
                        </button>
                    )}

                    <button className="mm-danger"
                        disabled={busy || !selected.length}
                        onClick={()=>prepare(
                            tab==="trash"?"purge":"trash",
                            selected
                        )}>
                        <Trash2 size={16}/>
                        {tab==="trash"?"Delete forever":"Move to Trash"}
                        ({selected.length})
                    </button>
                </div>

                {message && <p role="status">{message}</p>}

                {pending && (
                    <div className="mm-confirm">
                        <h3>
                            {pending.action==="purge"
                                ?"Permanently delete media?"
                                :pending.action==="restore"
                                ?"Restore selected media?"
                                :"Move selected media to Trash?"}
                        </h3>
                        <p>
                            {pending.ids.length} selected file(s).
                            {pending.action==="purge"
                                ?" This action cannot be undone."
                                :" Your files remain recoverable."}
                        </p>
                        <button disabled={busy}
                            onClick={()=>setPending(null)}>
                            Cancel
                        </button>
                        <button disabled={busy}
                            className="mm-danger"
                            onClick={execute}>
                            {busy?"Processing...":"Confirm"}
                        </button>
                    </div>
                )}

                <div className="mm-table">
                    <table>
                        <thead>
                            <tr>
                                <th>Select</th>
                                <th>Media name</th>
                                <th>Type</th>
                                <th>Size</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visible.map(item=>(
                                <tr key={item.id}>
                                    <td>
                                        <input type="checkbox"
                                            disabled={busy}
                                            checked={selected.includes(item.id)}
                                            onChange={e=>setSelected(old=>
                                                e.target.checked
                                                ?[...old,item.id].slice(0,100)
                                                :old.filter(id=>id!==item.id)
                                            )}
                                        />
                                    </td>
                                    <td><strong>{item.title}</strong></td>
                                    <td>{item.asset_type}</td>
                                    <td>
                                        {(item.size/1048576).toFixed(2)} MB
                                    </td>
                                    <td>
                                        {tab==="trash" && (
                                            <button disabled={busy}
                                                onClick={()=>prepare(
                                                    "restore",[item.id]
                                                )}>
                                                <RotateCcw size={15}/> Restore
                                            </button>
                                        )}

                                        <button className="mm-danger"
                                            disabled={busy}
                                            onClick={()=>prepare(
                                                tab==="trash"?"purge":"trash",
                                                [item.id]
                                            )}>
                                            <Trash2 size={15}/>
                                            {tab==="trash"
                                                ?"Delete forever":"Trash"}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {!visible.length && (
                    <div className="mm-empty">
                        <Trash2 size={32}/>
                        <p>{busy?"Loading...":"No matching media files."}</p>
                    </div>
                )}

                <p className="mm-protected">
                    <ShieldCheck size={18}/>
                    Referenced media and active production jobs are protected.
                </p>
            </div>
        </section>
    );
}
