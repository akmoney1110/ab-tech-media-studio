import {useState} from "react";

import {
    Search,
    LayoutTemplate,
    Palette,
    Plus,
    X,
    Check,
    Trash2,
} from "lucide-react";

import {
    categories,
    templates,
    defaultBrands,
} from "./templateEngine";

import "./TemplateGallery.css";

const STORAGE_KEY="ab-design-brand-kits-v1";

function readBrands(){
    try{
        const saved=JSON.parse(
            localStorage.getItem(STORAGE_KEY)||"null"
        );

        if(Array.isArray(saved)&&saved.length){
            return saved;
        }
    }catch{}

    return defaultBrands;
}

function Preview({template,brand}){

    const centered=[1,4].includes(template.variant%5);

    return (
        <div
            className={`tg-preview tg-variant-${template.variant%5}`}
            style={{
                aspectRatio:`${template.width}/${template.height}`,
                background:brand.primary,
                color:brand.text,
                "--accent":brand.secondary,
                textAlign:centered?"center":"left",
                alignItems:centered?"center":"flex-start",
            }}
        >
            <small style={{color:brand.secondary}}>
                {brand.name.toUpperCase()}
            </small>

            <div className="tg-preview-content">

                <span style={{color:brand.secondary}}>
                    {template.subtitle}
                </span>

                <strong style={{fontFamily:brand.headingFont}}>
                    {template.title}
                </strong>

                <i style={{background:brand.secondary}}/>

            </div>

            <small>{brand.tagline}</small>
        </div>
    );
}

export default function TemplateGallery({
    onApply,
    onClose,
}){

    const [brands,setBrands]=useState(readBrands);
    const [brandId,setBrandId]=useState(brands[0].id);
    const [category,setCategory]=useState("all");
    const [search,setSearch]=useState("");
    const [mode,setMode]=useState("templates");
    const [message,setMessage]=useState("");

    const brand=brands.find(b=>b.id===brandId)||brands[0];

    function persist(items){
        setBrands(items);

        try{
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(items)
            );
        }catch{
            setMessage("Brand updated for this session only.");
        }
    }

    function update(values){
        persist(brands.map(item=>
            item.id===brand.id
                ?{...item,...values}
                :item
        ));
    }

    function addBrand(){

        const item={
            ...defaultBrands[0],
            id:crypto.randomUUID(),
            name:"New brand",
            tagline:"Your brand slogan",
        };

        persist([...brands,item]);
        setBrandId(item.id);
        setMode("brands");
    }

    function removeBrand(){

        if(brands.length<=1)return;

        if(!window.confirm("Delete this saved brand kit?"))return;

        const remaining=brands.filter(
            item=>item.id!==brand.id
        );

        persist(remaining);
        setBrandId(remaining[0].id);
    }

    const visible=templates.filter(template=>
        (category==="all"||template.category===category)&&
        `${template.name} ${template.title} ${template.category}`
            .toLowerCase()
            .includes(search.toLowerCase())
    );

    return (
        <div className="tg-backdrop">

            <div className="tg-modal">

                <header className="tg-header">

                    <div>
                        <small>AB CREATIVE COLLECTION</small>
                        <h2>Templates & Brand Studio</h2>
                        <p>{templates.length} editable design variations</p>
                    </div>

                    <button onClick={onClose} aria-label="Close">
                        <X size={22}/>
                    </button>

                </header>

                <div className="tg-navigation">

                    <button
                        className={mode==="templates"?"active":""}
                        onClick={()=>setMode("templates")}
                    >
                        <LayoutTemplate size={18}/> Templates
                    </button>

                    <button
                        className={mode==="brands"?"active":""}
                        onClick={()=>setMode("brands")}
                    >
                        <Palette size={18}/> Brand kits
                    </button>

                    <select
                        value={brand.id}
                        onChange={e=>setBrandId(e.target.value)}
                    >
                        {brands.map(item=>(
                            <option key={item.id} value={item.id}>
                                {item.name}
                            </option>
                        ))}
                    </select>

                </div>

                {mode==="templates"?(
                    <>
                        <div className="tg-search">

                            <Search size={19}/>

                            <input
                                placeholder="Search templates..."
                                value={search}
                                onChange={e=>setSearch(e.target.value)}
                            />

                        </div>

                        <div className="tg-categories">

                            <button
                                className={category==="all"?"active":""}
                                onClick={()=>setCategory("all")}
                            >
                                All templates
                            </button>

                            {categories.map(item=>(
                                <button
                                    key={item.id}
                                    className={category===item.id?"active":""}
                                    onClick={()=>setCategory(item.id)}
                                >
                                    {item.name} ({item.count})
                                </button>
                            ))}

                        </div>

                        <div className="tg-grid">

                            {visible.map(template=>(
                                <button
                                    className="tg-card"
                                    key={template.id}
                                    onClick={()=>onApply(template,brand)}
                                >
                                    <Preview
                                        template={template}
                                        brand={brand}
                                    />

                                    <div className="tg-card-details">

                                        <strong>{template.name}</strong>

                                        <small>
                                            {template.width} × {template.height}
                                        </small>

                                        <span>Use template</span>

                                    </div>
                                </button>
                            ))}

                        </div>

                        {!visible.length&&(
                            <p>No matching templates.</p>
                        )}
                    </>
                ):(
                    <div className="tg-brand-editor">

                        <div className="tg-brand-list">

                            <button onClick={addBrand}>
                                <Plus size={18}/> Create brand
                            </button>

                            {brands.map(item=>(
                                <button
                                    key={item.id}
                                    className={brand.id===item.id?"active":""}
                                    onClick={()=>setBrandId(item.id)}
                                >
                                    <span
                                        className="tg-brand-dot"
                                        style={{background:item.secondary}}
                                    />

                                    {item.name}

                                    {brand.id===item.id&&<Check size={15}/>}
                                </button>
                            ))}

                        </div>

                        <div className="tg-brand-form">

                            <label>
                                Organization name
                                <input
                                    value={brand.name}
                                    maxLength={100}
                                    onChange={e=>update({name:e.target.value})}
                                />
                            </label>

                            <label>
                                Brand slogan
                                <input
                                    value={brand.tagline}
                                    maxLength={150}
                                    onChange={e=>update({tagline:e.target.value})}
                                />
                            </label>

                            <div className="tg-colors">

                                {[
                                    ["primary","Primary color"],
                                    ["secondary","Accent color"],
                                    ["text","Text color"],
                                ].map(([key,label])=>(
                                    <label key={key}>
                                        {label}

                                        <input
                                            type="color"
                                            value={brand[key]}
                                            onChange={e=>update({
                                                [key]:e.target.value
                                            })}
                                        />

                                        <small>{brand[key]}</small>
                                    </label>
                                ))}

                            </div>

                            {[
                                ["headingFont","Heading font"],
                                ["bodyFont","Body font"],
                            ].map(([key,label])=>(
                                <label key={key}>
                                    {label}

                                    <select
                                        value={brand[key]}
                                        onChange={e=>update({
                                            [key]:e.target.value
                                        })}
                                    >
                                        {[
                                            "Arial",
                                            "Helvetica",
                                            "Georgia",
                                            "Verdana",
                                            "Times New Roman",
                                            "Courier New",
                                        ].map(font=>(
                                            <option key={font}>{font}</option>
                                        ))}
                                    </select>
                                </label>
                            ))}

                            <Preview
                                template={templates[0]}
                                brand={brand}
                            />

                            <small>
                                {message||"Brand settings saved in this browser."}
                            </small>

                            <button
                                disabled={brands.length<=1}
                                onClick={removeBrand}
                            >
                                <Trash2 size={16}/> Delete brand
                            </button>

                        </div>

                    </div>
                )}

            </div>

        </div>
    );
}
