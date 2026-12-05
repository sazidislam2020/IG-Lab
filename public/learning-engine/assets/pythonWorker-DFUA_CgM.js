const M={BASE_URL:"./",DEV:!1,MODE:"production",PROD:!0,SSR:!1};let v=null;const R=`${M&&"./"||"/"}pyodide/`;function j(e=R){return v||(v=import("./pyodide-DqOaZBwY.js").then(({loadPyodide:t,version:r})=>t({indexURL:e,packageBaseUrl:`https://cdn.jsdelivr.net/pyodide/v${r}/full/`}))),v}const _="/home/pyodide",x=`${_}/data`,I=`
import sys, os, io, json, base64, warnings
warnings.filterwarnings("ignore", message=".*non-interactive.*")
os.environ.setdefault("MPLBACKEND", "AGG")

def _le_cell(v, n=200):
    try:
        import pandas as pd
    except Exception:
        pd = None
    if pd is not None and isinstance(v, (pd.DataFrame, pd.Series)):
        df = v.to_frame() if isinstance(v, pd.Series) else v
        head = df.head(n)
        idx_name = head.index.name or ""
        cols = [str(idx_name)] + [str(c) for c in head.columns]
        def cell(x):
            if x is None: return None
            try:
                if pd.isna(x): return None
            except Exception:
                pass
            if hasattr(x, "item"):
                try: x = x.item()
                except Exception: pass
            if isinstance(x, (int, float, str, bool)): return x
            return str(x)
        rows = [[cell(i)] + [cell(x) for x in r] for i, r in zip(head.index, head.itertuples(index=False, name=None))]
        return json.dumps({"kind": "table", "columns": cols, "rows": rows, "shape": list(df.shape), "series": isinstance(v, pd.Series)}, default=str)
    return json.dumps({"kind": "repr", "text": repr(v)})

def _le_missing(src):
    import importlib.util
    from pyodide.code import find_imports
    out = []
    for m in find_imports(src):
        try:
            if importlib.util.find_spec(m) is None:
                out.append(m)
        except Exception:
            out.append(m)
    return out

async def _le_exec(src, g):
    from pyodide.code import eval_code_async
    v = await eval_code_async(src, g, filename="<exec>")
    return None if v is None else _le_cell(v)

def _le_figures():
    out = []
    if "matplotlib.pyplot" in sys.modules:
        import matplotlib.pyplot as plt
        for num in plt.get_fignums():
            buf = io.BytesIO()
            plt.figure(num).savefig(buf, format="png", dpi=110, bbox_inches="tight")
            out.append(base64.b64encode(buf.getvalue()).decode())
        plt.close("all")
    return out

def _le_snapshot(root):
    snap = {}
    for dp, dn, fn in os.walk(root):
        if dp.startswith(root + "/data") or "/." in dp or "__pycache__" in dp:
            continue
        for f in fn:
            p = os.path.join(dp, f)
            try:
                st = os.stat(p)
                snap[p[len(root) + 1:]] = [st.st_size, st.st_mtime]
            except OSError:
                pass
    return snap
`,k=new WeakMap;function L(e){let t=k.get(e);return t||(t=e.toPy({}),e.runPython(I,{globals:t,filename:"<le-helpers>"}),k.set(e,t)),t}function A(e,t){const r=e.FS;try{r.mkdirTree(x)}catch{}for(const n of r.readdir(x))if(n!=="."&&n!=="..")try{r.unlink(`${x}/${n}`)}catch{}for(const n of t||[]){const s=String(n.name).replace(/[\\/]/g,"_");r.writeFile(`${x}/${s}`,n.bytes?n.bytes:String(n.text??""))}r.chdir(_)}async function C(e,t,r){const n=new Set;await e.loadPackagesFromImports(t??"",{messageCallback:l=>{const c=/^Loading (.+)/.exec(l)?.[1];if(!c||n.has(c))return;n.add(c);const d=c.split(/,\s*/),p=d.filter(E=>/^(numpy|pandas|matplotlib|scipy|scikit-learn|seaborn|statsmodels|sympy|networkx)$/i.test(E)),f=p.length?p:d.slice(0,2),m=d.length-f.length;r?.(`Loading ${f.join(", ")}${m>0?` and ${m} helper package${m>1?"s":""}`:""}…`)},errorCallback:()=>{}});const s=new Set(L(e).get("_le_missing")(t??"").toJs());/\b(read_excel|to_excel|ExcelWriter|openpyxl)\b/.test(t??"")&&s.add("openpyxl");const i={sklearn:"scikit-learn",bs4:"beautifulsoup4",yaml:"pyyaml",PIL:"pillow"},u=[...s].filter(l=>!e.runPython(`__import__("importlib.util").util.find_spec(${JSON.stringify(l)}) is not None`));if(!u.length)return;await e.loadPackage("micropip",{messageCallback:()=>{}});const o=e.pyimport("micropip");for(const l of u){const c=i[l]||l;r?.(`Installing ${c} from PyPI…`);try{await o.install(c)}catch{}}o.destroy?.()}async function U(e,t,{stdin:r=""}={}){const n=L(e),s=[],i=(a,y)=>{if(!y)return;const h=s[s.length-1];h&&h.kind===a?h.text+=y:s.push({kind:a,text:y})},u=a=>{const y=new TextDecoder;return{write:h=>(i(a,y.decode(h,{stream:!0})),h.length)}};e.setStdout(u("out")),e.setStderr(u("err"));const o=String(r).split(/\r?\n/);o.length&&o[o.length-1]===""&&o.pop(),e.setStdin({stdin:()=>{const a=o.shift();if(a!==void 0)return i("in",`${a}
`),`${a}
`}});const l=n.get("_le_snapshot")(_).toJs({dict_converter:Object.fromEntries}),c=$(e);let d=null,p=null,f=null,m=null;const E=performance.now();try{const a=await n.get("_le_exec")(t??"",c);typeof a=="string"&&(d=JSON.parse(a))}catch(a){({message:p,line:f}=N(a)),m=B(String(a?.message||a))}const D=Math.round(performance.now()-E);let P=[];try{P=n.get("_le_figures")().toJs()}catch{}const b=n.get("_le_snapshot")(_).toJs({dict_converter:Object.fromEntries}),J=Object.keys(b).filter(a=>!l[a]||l[a][0]!==b[a][0]||l[a][1]!==b[a][1]).map(a=>({name:a,size:b[a][0]}));return c.destroy?.(),e.setStdin({stdin:()=>{}}),s.length&&(s[s.length-1].text=s[s.length-1].text.replace(/\n$/,"")),{stream:s,value:d,figures:P,written:J,error:p,errorLine:f,traceback:m,ms:D}}function z(e,t){const r=`${_}/${String(t).replace(/^\/+/,"")}`;if(!r.startsWith(_+"/")||r.includes(".."))throw new Error("Not allowed");return e.FS.readFile(r)}function B(e){const t=e.split(`
`),r=[];let n=!1;for(const s of t){if(/^\s*File "(\/lib\/python|<le-helpers>)/.test(s)){n=!0;continue}n&&/^\s{4}/.test(s)||(n=!1,r.push(s))}return r.join(`
`).trim()}function $(e){return e.toPy({})}async function T(e,t){let r="",n="";e.setStdout({batched:i=>{r+=i+`
`}}),e.setStderr({batched:i=>{n+=i+`
`}});const s=$(e);try{return e.runPython(t??"",{globals:s}),{stdout:g(r),stderr:g(n),error:null,errorLine:null}}catch(i){const{message:u,line:o}=N(i);return{stdout:g(r),stderr:g(n),error:u,errorLine:o}}finally{s.destroy?.()}}async function G(e,t,r){let n="",s="";e.setStdout({batched:o=>{n+=o+`
`}}),e.setStderr({batched:o=>{s+=o+`
`}});const i=[],u=$(e);try{e.runPython(t??"",{globals:u})}catch(o){const{message:l,line:c}=N(o);return u.destroy?.(),{stdout:g(n),stderr:g(s),error:l,errorLine:c,results:[]}}for(const o of r||[]){let l,c=null;try{l=e.runPython(`repr(${o.expr})`,{globals:u})}catch(p){c=N(p).message}if(c){i.push({expr:o.expr,ok:!1,actual:null,expected:o.expected,message:`Error: ${c}`});continue}const d=H(l,o.expected,o.cmp,o.type);i.push({expr:o.expr,ok:d,actual:l,expected:o.expected,message:d?"":`Expected ${V(o.expected)}, got ${l}`})}return u.destroy?.(),{stdout:g(n),stderr:g(s),error:null,errorLine:null,results:i}}function H(e,t,r="equals",n){if(n){const l=S(e),c=n==="str"?JSON.stringify(String(t).trim()):S(O(t));return r==="contains"?l.includes(c):l===c}const s=S(e),i=S(O(t));if(r==="contains")return s.includes(i);const u=Number(s),o=Number(i);return!Number.isNaN(u)&&!Number.isNaN(o)&&s!==""&&i!==""?Math.abs(u-o)<1e-6:s===i}function S(e){let t=String(e).trim();t=t.replace(/\bTrue\b/g,"true").replace(/\bFalse\b/g,"false").replace(/\bNone\b/g,"null"),t=t.replace(/'/g,'"'),t=t.replace(/\(/g,"[").replace(/\)/g,"]");try{t=JSON.stringify(JSON.parse(t))}catch{}return t}function O(e){if(typeof e=="string"){const t=e.trim();try{return JSON.parse(t),t}catch{}return`"${t}"`}return JSON.stringify(e)}function V(e){return typeof e=="string"?e:JSON.stringify(e)}function N(e){const t=String(e&&e.message?e.message:e),r=t.split(`
`);let n=null;for(let i=r.length-1;i>=0;i--){const u=r[i].match(/File "<(?:exec|string)>", line (\d+)/);if(u){n=parseInt(u[1],10);break}}return{message:(r.filter(i=>i.trim()).pop()||t).replace(/^Error:?\s*/,"")||t,line:n}}function g(e){return e.replace(/\n+$/,"")}const W={BASE_URL:"./",DEV:!1,MODE:"production",PROD:!0,SSR:!1};let w=null,F=`${W&&"./"||"/"}pyodide/`;function q(){return w||(w=j(F)),w}self.onmessage=async e=>{const{id:t,type:r,code:n,tests:s,files:i,stdin:u,name:o,indexURL:l}=e.data||{};l&&(F=l);const c=d=>self.postMessage({id:t,status:d});try{!w&&c("Starting Python…");const p=await q();if(i&&A(p,i),r==="read"){const m=z(p,o);self.postMessage({id:t,ok:!0,bytes:m},[m.buffer]);return}n&&await C(p,n,c),c(null);let f;r==="grade"?f=await G(p,n,s):r==="cell"?f=await U(p,n,{stdin:u}):f=await T(p,n),self.postMessage({id:t,ok:!0,...f})}catch(d){self.postMessage({id:t,ok:!1,error:String(d&&d.message?d.message:d)})}};
