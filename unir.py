# Une fuente/ en un solo HTML. Antes: npm i three@0.183.2 esbuild @fontsource/barlow-condensed
import re,base64,json,subprocess,shutil,os
S='fuente/';B='b/';shutil.rmtree(B,ignore_errors=True);shutil.copytree(S+'js',B+'js')
T={}
for f in os.listdir(S+'tex'):T[f]='data:image/%s;base64,'%('webp' if f.endswith('webp') else 'jpeg')+base64.b64encode(open(S+'tex/'+f,'rb').read()).decode()
n=0
for f in os.listdir(B+'js'):
    s=open(B+'js/'+f).read();s,k=re.subn(r"new URL\(`\.\./tex/(.*?)`, import\.meta\.url\)\.href",r"window.TEXTURAS[`\1`]",s);n+=k;assert 'import.meta' not in s;open(B+'js/'+f,'w').write(s)
print('rutas cambiadas',n)
subprocess.run(['npx','esbuild',B+'js/juego.js','--bundle','--minify','--format=iife','--target=es2020','--legal-comments=inline','--outfile='+B+'j.js','--alias:three=three'],check=True,env={**os.environ,'NODE_PATH':os.path.abspath('node_modules')})
j=open(B+'j.js').read().replace('</script','<\\/script')
fn=''
for w,st in((500,'normal'),(600,'normal'),(700,'normal'),(700,'italic'),(800,'italic')):
    d=base64.b64encode(open(f'node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-{w}-{st}.woff2','rb').read()).decode();fn+=f'@font-face{{font-family:"Barlow Condensed";font-weight:{w};font-style:{st};src:url(data:font/woff2;base64,{d}) format("woff2")}}\n'
h=open(S+'index.html').read()
h=re.sub(r'<meta name="claude:search".*?>\n','',h);h=re.sub(r'<link rel="preconnect".*?>\n','',h);h=re.sub(r'<link rel="stylesheet" href="https://fonts.*?>\n',lambda m:'<style>\n'+fn+'</style>\n',h)
h=h.replace('<style>','<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Curva del Faro"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n<style>',1)
h=re.sub(r'<script type="importmap">.*?</script>\n','',h,flags=re.S)
cr=open(S+'creditos.txt').read().replace('--','- -')
a='<script type="module" src="./js/juego.js"></script>';assert a in h
PRE=r"""<script>window.onerror=function(m){if(!window.__juego){var e=document.getElementById("carga-t");if(e)e.textContent="No arranca en este navegador: "+m+" ("+navigator.userAgent+")"}};if(!Array.prototype.at)Array.prototype.at=function(i){return this[i<0?this.length+i:i]};if(!Element.prototype.replaceChildren)Element.prototype.replaceChildren=function(){while(this.lastChild)this.removeChild(this.lastChild);this.append.apply(this,arguments)}</script>"""
h=h.replace(a,"<!--\n"+cr+"\n-->\n"+PRE+"\n<script>window.TEXTURAS="+json.dumps(T)+"</script>\n<script>"+j+"</script>")
print('externos',set(re.findall(r'(?:src|href)="(https?://[^"]+)',h)))
open('curva-del-faro.html','w').write(h);print(len(h)/1e6,'MB')
