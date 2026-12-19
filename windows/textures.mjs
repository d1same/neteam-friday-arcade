import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
// Keep original art and the optional HD archive intact. Import smaller game
// textures in both exports so cold WebGL sessions decode less on the main thread.
for(const folder of ['art','surfaces','models']){
 const dir='native/'+folder
 for(const file of readdirSync(dir)){
  if(!file.endsWith('.webp.import')||file.includes('-map.webp'))continue
  const path=dir+'/'+file
  const old=readFileSync(path,'utf8')
  const sky=/^(coast|harbor|ridge|galaxy|orbital|skyline|midnight)\./.test(file)
  const limit=folder==='models'?512:sky?1536:1024
  const next=old.replace(/process\/size_limit=\d+/,'process/size_limit='+limit)
    .replace('compress/mode=0','compress/mode=1')
    .replace(/compress\/lossy_quality=[\d.]+/,'compress/lossy_quality=0.84')
  if(next!==old)writeFileSync(path,next)
 }
}
