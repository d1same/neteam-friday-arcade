// Rebuild the licensed GLB subsets using Node and glTF Transform (see README).
import {NodeIO,Logger} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {prune, dedup, simplify, join, flatten, resample} from '@gltf-transform/functions'
import {MeshoptSimplifier} from 'meshoptimizer'
import fs from 'node:fs'
await MeshoptSimplifier.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).setLogger(new Logger(Logger.Verbosity.ERROR))
const names=['marcus','sophia','arjun','mia','priya','james','aisha','kenji','olivia','car']
const out='native/models'
fs.mkdirSync(out,{recursive:true})
for(const name of names){
  const doc=await io.read('sdk/'+name+'.glb')
  doc.setLogger(new Logger(Logger.Verbosity.ERROR))
  const root=doc.getRoot()
  if(name==='car'){
    for(const n of root.listNodes()){
      if(/Interior|License|Engine|BrakeDisc|BrakePad|BodyHoodUnder|Axles/.test(n.getName())) n.setMesh(null)
    }
    for(const ext of root.listExtensionsUsed())if(!['KHR_texture_transform','KHR_materials_clearcoat'].includes(ext.extensionName))ext.dispose()
    for(const m of root.listMaterials()){
      if(/Glass/.test(m.getName()))m.setBaseColorFactor([.03,.049,.078,1]).setMetallicFactor(.67).setRoughnessFactor(.17).setAlphaMode('OPAQUE')
      if(/Paint/.test(m.getName()))m.setBaseColorTexture(null)
    }
    await doc.transform(prune(),flatten(),join({keepNamed:false}),simplify({simplifier:MeshoptSimplifier,ratio:.45,error:.005}),prune())
  }else{
    for(const n of root.listNodes())if(n.getMesh()&&!['Body','Hair','Shoes','Skin_original','Outfit_original'].includes(n.getName()))n.dispose()
    for(const a of root.listAnimations())if(!['Idle','Walk'].includes(a.getName()))a.dispose()
    for(const n of root.listNodes())n.setWeights([])
    for(const m of root.listMeshes()){
      m.setWeights([]).setExtras({})
      for(const p of m.listPrimitives())for(const t of p.listTargets())p.removeTarget(t)
    }
    for(const a of root.listAnimations())for(const c of a.listChannels())if(c.getTargetPath()==='weights')c.dispose()
    for(const m of root.listMaterials())m.setMetallicRoughnessTexture(null).setMetallicFactor(.03).setRoughnessFactor(.73)
    await doc.transform(prune(),resample(),dedup())
  }
  const path=out+'/'+name+'.glb'
  await io.write(path,doc)
  console.log(name,root.listNodes().length,root.listMeshes().length,fs.statSync(path).size)
}
