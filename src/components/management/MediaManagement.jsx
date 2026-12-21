import {useEffect, useState} from "react";
import {Trash2, RefreshCw, ShieldCheck, Search} from "lucide-react";
import api from "../../services/api";
import "./MediaManagement.css";

const categories = {
    assets: "Media files",
    downloads: "Download history",
    exports: "Exports",
    projects: "Video projects",
    subtitles: "Subtitles",
    academy: "Academy projects",
    documents: "Textbooks",
    pdfs: "PDF exports",
    presentations: "Presentations",
    batches: "Batch history",
};

export default function MediaManagement({refresh}) {
    const [category, setCategory] = useState("assets");
    const [items, setItems] = useState([]);
    const [selected, setSelected] = useState([]);
    const [query, setQuery] = useState("");
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [confirm, setConfirm] = useState(false);
    const [total, setTotal] = useState(0);

    async function load() {
        setBusy(true);
        setSelected([]);
        try {
            const response = await api.get("management/", {
                params: {category}
            });
            setItems(response.data.items);
            setTotal(response.data.total);
        } catch (error) {
            setMessage(error.response?.data?.detail ||
                "Unable to load records.");
        } finally {
            setBusy(false);
        }
    }

    useEffect(() => {
        setItems([]);
        setMessage("");
        setConfirm(false);
        load();
    }, [category]);

    const visible = items.filter(item =>
        `${item.title} ${item.status} ${item.asset_type}`
            .toLowerCase().includes(query.toLowerCase())
    );

    const eligible = visible.filter(item => item.can_delete);

    async function remove() {
        setBusy(true);
        setConfirm(false);
        try {
            const response = await api.post("management/", {
                category,
                ids: selected,
                confirm: true,
            });
            await load();
            await refresh?.();
            setMessage(response.data.detail);
        } catch (error) {
            setMessage(error.response?.data?.detail ||
                "Unable to delete records.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="mm-centre">
            <div className="mm-hero">
                <small>AB TECH MEDIA STUDIO</small>
                <h1>Media Management</h1>
                <p>Manage your creative workspace and stored records.</p>
            </div>

            <div className="mm-stats">
                <article>
                    <small>Total records</small>
                    <strong>{total}</strong>
                </article>
                <article>
                    <small>Listed file size</small>
                    <strong>
                        {(items.reduce((sum, x) =>
                            sum + x.size, 0) / 1048576).toFixed(2)} MB
                    </strong>
                </article>
                <article>
                    <small>Selected records</small>
                    <strong>{selected.length}</strong>
                </article>
            </div>

            <div className="mm-tabs">
                {Object.entries(categories).map(([id, title]) =>
                    <button key={id}
                        disabled={busy}
                        className={category === id ? "active" : ""}
                        onClick={() => setCategory(id)}>
                        {title}
                    </button>
                )}
            </div>

            <div className="mm-panel">
                <div className="mm-toolbar">
                    <div className="mm-search">
                        <Search size={18}/>
                        <input value={query}
                            placeholder="Search records..."
                            onChange={e => setQuery(e.target.value)}/>
                    </div>

                    <button disabled={busy} onClick={load}>
                        <RefreshCw size={17}/> Refresh
                    </button>

                    <button disabled={busy || !eligible.length}
                        onClick={() => setSelected(
                            eligible.slice(0,100).map(x => x.id)
                        )}>
                        Select eligible
                    </button>

                    <button className="mm-danger"
                        disabled={busy || !selected.length}
                        onClick={() => setConfirm(true)}>
                        <Trash2 size={17}/> Delete ({selected.length})
                    </button>
                </div>

                {message && <p role="status">{message}</p>}

                {confirm && (
                    <div className="mm-confirm">
                        <h3>Permanently delete selected history?</h3>
                        <p>This removes history records, not imported media.
                            This action cannot be undone.</p>
                        <button onClick={() => setConfirm(false)}>
                            Cancel
                        </button>
                        <button className="mm-danger" onClick={remove}>
                            Confirm deletion
                        </button>
                    </div>
                )}

                <div className="mm-table">
                    <table>
                        <thead>
                            <tr>
                                <th>Select</th>
                                <th>Name</th>
                                <th>Status</th>
                                <th>Size</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visible.map(item => (
                                <tr key={item.id}>
                                    <td>
                                        <input type="checkbox"
                                            disabled={!item.can_delete || busy}
                                            checked={selected.includes(item.id)}
                                            onChange={e => setSelected(old =>
                                                e.target.checked
                                                ? [...old,item.id].slice(0,100)
                                                : old.filter(id => id !== item.id)
                                            )}/>
                                    </td>
                                    <td>
                                        <strong>{item.title}</strong>
                                        <small>{item.asset_type}</small>
                                    </td>
                                    <td>{item.status}</td>
                                    <td>
                                        {(item.size / 1048576).toFixed(2)} MB
                                    </td>
                                    <td>
                                        {item.can_delete ? (
                                            <button className="mm-danger"
                                                disabled={busy}
                                                onClick={() => {
                                                    setSelected([item.id]);
                                                    setConfirm(true);
                                                }}>
                                                <Trash2 size={16}/> Delete
                                            </button>
                                        ) : (
                                            <span className="mm-protected">
                                                <ShieldCheck size={16}/>
                                                Protected
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {!visible.length && (
                    <p className="mm-empty">
                        {busy ? "Loading records..." : "No matching records."}
                    </p>
                )}

                {total > 500 && <p>Showing latest 500 records.</p>}
            </div>
        </section>
    );
}
