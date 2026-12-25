import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
const require=createRequire(resolve(process.env.CODE_REPO,'apps/web/package.json'))
const {chromium}=require('playwright')
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const origin='http://127.0.0.1:3041'
 const entries=[]
 const check=async(url,expected)=>{
   const response=await page.goto(origin+url,{timeout:120000});const status=response.status()
   const stage=await page.getByTestId('p0-unit-classroom').count()
   const text=(await page.locator('body').innerText()).slice(0,100)
   entries.push({route:url,status,stage,observed:text})
   assert.equal(status,expected,url);assert.equal(stage,0,url)
 }
 for(const unit of ['P1-U3','P1-U4']){
   for(let i=1;i<=6;i++)await check('/learn/python-lab/'+unit+'-L0'+i,404)
   await check('/learn/practice/unit/'+unit,404)
 }
 await check('/learn/pygame-local-preview/P1-U3-L01',404)
 const res=await page.goto(origin+'/learn/python-lab/P1-U1-L01',{timeout:120000})
 assert.equal(res.status(),200);await page.getByTestId('p0-unit-classroom').waitFor({timeout:60000})
 const control={route:'/learn/python-lab/P1-U1-L01',status:res.status(),stage:await page.getByTestId('p0-unit-classroom').count()}
 console.log(JSON.stringify({allPygameRoutesClosed:entries.length,entries,existingP1PreviewControl:control}))
}finally{await browser.close()}
