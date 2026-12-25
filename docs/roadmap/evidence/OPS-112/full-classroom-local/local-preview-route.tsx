// LOCAL ONLY: never publish this route or the candidate runtime assets.
import { notFound } from 'next/navigation'
import { PythonUnitClassroom } from '@/features/python-lab/python-unit-classroom'
import { p1U3Lessons } from '@/features/python-lab/p1-u3-lessons'
import { p1U4Lessons } from '@/features/python-lab/p1-u4-lessons'
export const dynamic='force-dynamic'
const manifest = {"js": {"bytes": 423927, "sha256": "8e06ba7d62184fd95e82354d48b424bcb6c2cd1e8d3398ab0e375967f018f319"}, "wasm": {"bytes": 13644176, "sha256": "e43120c2a0322fad74f3e516ff319b4622d3f58f4acec91b854b06dfb2225ad9"}, "stdlib": {"bytes": 3118975, "sha256": "065fd0396232d8e2429ed7a8b75b657a2bc6aa644d822c04bed19a24570c6739"}, "pygame": {"bytes": 114082, "sha256": "091f2e2b4176d5cf7649f4644c0f69768e7c7ddd330d875bdb2eb2fa62f2704a"}, "hit": {"bytes": 8864, "sha256": "2103ae4fe87591b00423fe46763cfd1ad7b440551a08cbcc706840aefcc3ccfc"}, "miss": {"bytes": 17684, "sha256": "a15f024a6d4b14604d53c9e0237352ca40734b61b884d3005d8cab77001f3f56"}}
export default async function Page({params,searchParams}:{params:Promise<{lessonId:string}>;searchParams:Promise<{work?:string}>}){
 if(process.env.KC_LOCAL_PYGAME_PREVIEW!=='1')notFound()
 const {lessonId}=await params
 const lesson=[...p1U3Lessons,...p1U4Lessons].find(x=>x.id===lessonId)
 if(!lesson)notFound()
 return <PythonUnitClassroom lesson={lesson} localPreview={{manifest,openSaved:(await searchParams).work==='1'}}/>
}
