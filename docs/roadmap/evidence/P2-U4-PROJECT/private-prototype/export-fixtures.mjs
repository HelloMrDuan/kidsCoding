import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {join,resolve} from 'node:path'
const app=resolve(process.env.CODE_REPO,'apps/web'),require=createRequire(join(app,'package.json'))
const {createServer}=await import(pathToFileURL(require.resolve('vite')).href)
const s=await createServer({root:app,configFile:false,logLevel:'error',resolve:{alias:{'@':join(app,'src')}},server:{middlewareMode:true},appType:'custom'})
try{
 const {p2U4ProjectReference,p2U4ProjectLesson}=await s.ssrLoadModule('/src/features/python-lab/p2-u4-project.ts')
 console.log(JSON.stringify({reference:p2U4ProjectReference,lesson:p2U4ProjectLesson},null,2))
}finally{await s.close()}
