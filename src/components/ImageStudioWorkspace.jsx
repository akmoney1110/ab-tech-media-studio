import {useState,lazy,Suspense} from "react";

import {
    Image,
    Layers,
} from "lucide-react";

import ProfessionalImageStudio from "./ProfessionalImageStudio";
const DesignStudio=lazy(
    ()=>import("./design/DesignStudio")
);
const IntelligentImageStudio=lazy(
    ()=>import("./IntelligentImageStudio")
);
import {WandSparkles} from "lucide-react";

// INTELLIGENT_IMAGE_WORKSPACE_V1


import "./ImageStudioWorkspace.css";

export default function ImageStudioWorkspace(props){

    const [mode,setMode]=useState("photo");
    const [designOpened,setDesignOpened]=useState(false);
    const [intelligentOpened,setIntelligentOpened]=useState(false);


    function openDesign(){
        setDesignOpened(true);
        setMode("design");
    }

    return (
        <div className="isw-root">

            <div className="isw-navigation">

                <div className="isw-heading">
                    <small>AB TECH MEDIA STUDIO</small>
                    <h2>Image & Design</h2>
                    <p>Enhance images. Create exceptional designs.</p>
                </div>

                <div className="isw-tabs">

                    <button
                        className={mode==="photo"?"active":""}
                        onClick={()=>setMode("photo")}
                    >
                        <Image size={23}/>
                        <div>
                            <strong>Photo Editor</strong>
                            <small>Enhance and transform</small>
                        </div>
                    </button>

                    <button
                        className={mode==="design"?"active":""}
                        onClick={openDesign}
                    >
                        <Layers size={23}/>
                        <div>
                            <strong>Design Studio</strong>
                            <small>Create and compose</small>
                        </div>
                    </button>


                    <button
                        className={mode==="intelligent"?"active":""}
                        onClick={()=>{
                            setIntelligentOpened(true);
                            setMode("intelligent");
                        }}
                    >
                        <WandSparkles size={23}/>
                        <div>
                            <strong>Intelligent Studio</strong>
                            <small>Remove and enhance</small>
                        </div>
                    </button>

                </div>

            </div>

            <div hidden={mode!=="photo"}>
                <ProfessionalImageStudio
                    {...props}
                    active={mode==="photo"}
                />
            </div>

            {designOpened&&(
                <div hidden={mode!=="design"}>
                    <Suspense fallback={<div className="panel">Loading Design Studio...</div>}>
                        <DesignStudio
                            {...props}
                            active={mode==="design"}
                        />
                    </Suspense>
                </div>
            )}

            {intelligentOpened&&(
                <div hidden={mode!=="intelligent"}>
                    <Suspense fallback={<div className="panel">Loading Intelligent Studio...</div>}>
                        <IntelligentImageStudio
                            {...props}
                            active={mode==="intelligent"}
                        />
                    </Suspense>
                </div>
            )}


        </div>
    );
}

// IMAGE_WORKSPACE_FINAL_V1
