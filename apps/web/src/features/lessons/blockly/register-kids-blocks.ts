import * as Blockly from 'blockly'

import { getKidsBlockLabel, kidsBlockLabels } from './block-labels'
import { REPEAT_TIMES_OPTIONS } from './program-tree'

export { getKidsBlockLabel, kidsBlockLabels }

/**
 * TQ-009: move/repeat blocks carry their text in a named, serializable label field so the
 * workspace can show “向右飞 100 步” for the butterfly while the block type stays move_right.
 */
export const BLOCK_LABEL_FIELD = 'LABEL'

const ICONS: Record<string, string> = {
  flag: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M6%203v18%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.6%22%20stroke-linecap%3D%22round%22/%3E%3Cpath%20d%3D%22M7%204h11l-3%204%203%204H7z%22%20fill%3D%22%234cd964%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.6%22%20stroke-linejoin%3D%22round%22/%3E%3C/svg%3E',
  hand: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M9%2012V5a1.6%201.6%200%200%201%203.2%200v5.5V4a1.6%201.6%200%200%201%203.2%200v7V6a1.6%201.6%200%200%201%203.2%200v8c0%204-2.6%207-6.6%207-2.6%200-4.2-1.3-5.6-3.4L4%2014.2a1.5%201.5%200%200%201%202.4-1.8z%22%20fill%3D%22%23fff%22/%3E%3C/svg%3E',
  arrow: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%209.5h10V5l8%207-8%207v-4.5H3z%22%20fill%3D%22%23fff%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.4%22%20stroke-linejoin%3D%22round%22/%3E%3C/svg%3E',
  bubble: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M4%205h16a1%201%200%200%201%201%201v9a1%201%200%200%201-1%201h-9l-5%204v-4H4a1%201%200%200%201-1-1V6a1%201%200%200%201%201-1z%22%20fill%3D%22%23fff%22/%3E%3Ccircle%20cx%3D%228.5%22%20cy%3D%2210.5%22%20r%3D%221.4%22%20fill%3D%22%233fbf6a%22/%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2210.5%22%20r%3D%221.4%22%20fill%3D%22%233fbf6a%22/%3E%3Ccircle%20cx%3D%2215.5%22%20cy%3D%2210.5%22%20r%3D%221.4%22%20fill%3D%22%233fbf6a%22/%3E%3C/svg%3E',
  picture: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Crect%20x%3D%223%22%20y%3D%225%22%20width%3D%2218%22%20height%3D%2214%22%20rx%3D%222.5%22%20fill%3D%22%23fff%22/%3E%3Cpath%20d%3D%22M5%2017l5-6%204%204%202-2%203%204z%22%20fill%3D%22%238a63df%22/%3E%3Ccircle%20cx%3D%2216.5%22%20cy%3D%229%22%20r%3D%221.8%22%20fill%3D%22%23ffc94a%22/%3E%3C/svg%3E',
  swap: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M5%208h12l-3-3M19%2016H7l3%203%22%20fill%3D%22none%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.6%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22/%3E%3C/svg%3E',
  repeat: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M5%2012a7%207%200%200%201%2012-5l2%202M19%2012a7%207%200%200%201-12%205l-2-2%22%20fill%3D%22none%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.6%22%20stroke-linecap%3D%22round%22/%3E%3Cpath%20d%3D%22M19%204v5h-5M5%2020v-5h5%22%20fill%3D%22none%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.6%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22/%3E%3C/svg%3E',
  arrowUp: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cg%20transform%3D%22rotate%28-90%2012%2012%29%22%3E%3Cpath%20d%3D%22M3%209.5h10V5l8%207-8%207v-4.5H3z%22%20fill%3D%22%23fff%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.4%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E',
  arrowDown: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cg%20transform%3D%22rotate%2890%2012%2012%29%22%3E%3Cpath%20d%3D%22M3%209.5h10V5l8%207-8%207v-4.5H3z%22%20fill%3D%22%23fff%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.4%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E',
  arrowLeft: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cg%20transform%3D%22rotate%28180%2012%2012%29%22%3E%3Cpath%20d%3D%22M3%209.5h10V5l8%207-8%207v-4.5H3z%22%20fill%3D%22%23fff%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.4%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E',
  forward: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M5%2020V9a3%203%200%200%201%203-3h7V2l6%206-6%206v-4H9v10z%22%20fill%3D%22%23fff%22%2F%3E%3C%2Fsvg%3E',
  turnLeft: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M19%2020v-7a5%205%200%200%200-5-5H8%22%20fill%3D%22none%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.8%22%20stroke-linecap%3D%22round%22%2F%3E%3Cpath%20d%3D%22M10%203%204%208l6%205z%22%20fill%3D%22%23fff%22%2F%3E%3C%2Fsvg%3E',
  turnRight: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M5%2020v-7a5%205%200%200%201%205-5h6%22%20fill%3D%22none%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.8%22%20stroke-linecap%3D%22round%22%2F%3E%3Cpath%20d%3D%22M14%203l6%205-6%205z%22%20fill%3D%22%23fff%22%2F%3E%3C%2Fsvg%3E',
  key: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Ccircle%20cx%3D%228%22%20cy%3D%2212%22%20r%3D%224.6%22%20fill%3D%22none%22%20stroke%3D%22%23ffe066%22%20stroke-width%3D%222.8%22%2F%3E%3Cpath%20d%3D%22M12.4%2012H21M18%2012v3.5M15.4%2012v2.6%22%20stroke%3D%22%23ffe066%22%20stroke-width%3D%222.8%22%20stroke-linecap%3D%22round%22%2F%3E%3C%2Fsvg%3E',
  sun: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%224.6%22%20fill%3D%22%23fff%22%2F%3E%3Cpath%20d%3D%22M12%202.5v3M12%2018.5v3M2.5%2012h3M18.5%2012h3M5.3%205.3l2.1%202.1M16.6%2016.6l2.1%202.1M5.3%2018.7l2.1-2.1M16.6%207.4l2.1-2.1%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.2%22%20stroke-linecap%3D%22round%22%2F%3E%3C%2Fsvg%3E',
  bell: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M6%2017V11a6%206%200%200%201%2012%200v6l2%202H4z%22%20fill%3D%22%23fff%22%2F%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2220.5%22%20r%3D%222%22%20fill%3D%22%23fff%22%2F%3E%3Cpath%20d%3D%22M12%203v2%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.2%22%20stroke-linecap%3D%22round%22%2F%3E%3C%2Fsvg%3E',
  star: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M12%203l2.6%205.6%206%20.7-4.5%204.1%201.2%206L12%2016.4%206.7%2019.4l1.2-6L3.4%209.3l6-.7z%22%20fill%3D%22%23fff%22%2F%3E%3C%2Fsvg%3E',
  door: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M5%2021V10a7%207%200%200%201%2014%200v11z%22%20fill%3D%22%23fff%22%2F%3E%3Ccircle%20cx%3D%2215%22%20cy%3D%2215%22%20r%3D%221.6%22%20fill%3D%22%23b06a2b%22%2F%3E%3C%2Fsvg%3E',
  glowOn: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%225%22%20fill%3D%22%23fff%22%2F%3E%3Cg%20stroke%3D%22%23fff%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%3E%3Cpath%20d%3D%22M12%202v3M12%2019v3M2%2012h3M19%2012h3M5%205l2%202M17%2017l2%202M5%2019l2-2M17%207l2-2%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E',
  glowOff: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%226%22%20fill%3D%22none%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.4%22%2F%3E%3Cpath%20d%3D%22M7%2017%2017%207%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.4%22%20stroke-linecap%3D%22round%22%2F%3E%3C%2Fsvg%3E',
  water: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M4%209%20h11%20v9%20a2%202%200%200%201-2%202%20H6%20a2%202%200%200%201-2-2%20z%22%20fill%3D%22%23fff%22%2F%3E%3Cpath%20d%3D%22M15%2011%20l5-4%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.4%22%20stroke-linecap%3D%22round%22%2F%3E%3Cpath%20d%3D%22M6%209%20a4%204%200%200%201%207%200%22%20fill%3D%22none%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222%22%2F%3E%3Cpath%20d%3D%22M21%2012%20q1.5%202.5%200%203.5%20q-1.5-1%200-3.5%22%20fill%3D%22%23fff%22%2F%3E%3C%2Fsvg%3E',
  jump: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2018%20Q12%201%2021%2018%22%20fill%3D%22none%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.6%22%20stroke-linecap%3D%22round%22%2F%3E%3Cpath%20d%3D%22M17%2015%20l4%203%201-5%22%20fill%3D%22none%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.6%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3Ccircle%20cx%3D%223%22%20cy%3D%2219%22%20r%3D%221.8%22%20fill%3D%22%23fff%22%2F%3E%3C%2Fsvg%3E',
  // G0-U3-L06: original drum icon (drum head, body and two sticks), drawn for this block.
  drum: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cellipse%20cx%3D%2212%22%20cy%3D%229%22%20rx%3D%228%22%20ry%3D%223%22%20fill%3D%22%23fff%22%2F%3E%3Cpath%20d%3D%22M4%209v7c0%201.7%203.6%203%208%203s8-1.3%208-3V9%22%20fill%3D%22none%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.2%22%2F%3E%3Cpath%20d%3D%22M14%206l5-4M10%206L5%202%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%2F%3E%3C%2Fsvg%3E',
  pawRed: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cellipse%20cx%3D%2212%22%20cy%3D%2215.5%22%20rx%3D%225%22%20ry%3D%224.2%22%20fill%3D%22%23e5484d%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.6%22%2F%3E%3Ccircle%20cx%3D%226%22%20cy%3D%229%22%20r%3D%222.2%22%20fill%3D%22%23e5484d%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.4%22%2F%3E%3Ccircle%20cx%3D%2210%22%20cy%3D%225.6%22%20r%3D%222.2%22%20fill%3D%22%23e5484d%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.4%22%2F%3E%3Ccircle%20cx%3D%2214%22%20cy%3D%225.6%22%20r%3D%222.2%22%20fill%3D%22%23e5484d%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.4%22%2F%3E%3Ccircle%20cx%3D%2218%22%20cy%3D%229%22%20r%3D%222.2%22%20fill%3D%22%23e5484d%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.4%22%2F%3E%3C%2Fsvg%3E',
  pawBlue: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cellipse%20cx%3D%2212%22%20cy%3D%2215.5%22%20rx%3D%225%22%20ry%3D%224.2%22%20fill%3D%22%233e7bfa%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.6%22%2F%3E%3Ccircle%20cx%3D%226%22%20cy%3D%229%22%20r%3D%222.2%22%20fill%3D%22%233e7bfa%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.4%22%2F%3E%3Ccircle%20cx%3D%2210%22%20cy%3D%225.6%22%20r%3D%222.2%22%20fill%3D%22%233e7bfa%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.4%22%2F%3E%3Ccircle%20cx%3D%2214%22%20cy%3D%225.6%22%20r%3D%222.2%22%20fill%3D%22%233e7bfa%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.4%22%2F%3E%3Ccircle%20cx%3D%2218%22%20cy%3D%229%22%20r%3D%222.2%22%20fill%3D%22%233e7bfa%22%20stroke%3D%22%23fff%22%20stroke-width%3D%221.4%22%2F%3E%3C%2Fsvg%3E',
}

/** OPS-060 G0-U4: original icons for the condition/state blocks. */
const OPS060_ICONS = {
  lever: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Crect%20x%3D%224%22%20y%3D%2218%22%20width%3D%2216%22%20height%3D%223%22%20rx%3D%221.5%22%20fill%3D%22%23fff%22%2F%3E%3Cpath%20d%3D%22M12%2018V7%22%20stroke%3D%22%23fff%22%20stroke-width%3D%223%22%20stroke-linecap%3D%22round%22%2F%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%226%22%20r%3D%224%22%20fill%3D%22%23fff%22%2F%3E%3C%2Fsvg%3E',
  pinecone: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M12%2021c-5-2-7-7-7-11%200-4%203-7%207-7s7%203%207%207c0%204-2%209-7%2011z%22%20fill%3D%22%23fff%22%2F%3E%3Cpath%20d%3D%22M12%204v15M7%209l10%205M17%209L7%2014M9%205l3%203%203-3%22%20stroke%3D%22%23a0522d%22%20stroke-width%3D%221.4%22%20stroke-linecap%3D%22round%22%2F%3E%3C%2Fsvg%3E',
  signal: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Crect%20x%3D%227%22%20y%3D%222%22%20width%3D%2210%22%20height%3D%2220%22%20rx%3D%224%22%20fill%3D%22%23fff%22%2F%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%227%22%20r%3D%222.2%22%20fill%3D%22%23e5484d%22%2F%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%222.2%22%20fill%3D%22%23ffc94a%22%2F%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2217%22%20r%3D%222.2%22%20fill%3D%22%234cd964%22%2F%3E%3C%2Fsvg%3E',
}

/**
 * Cartoon, child-friendly block theme: Scratch-like chunky "zelos" shapes,
 * one bright colour per category and a small white icon on every block.
 * Colours follow the V2 prototype block palette (event amber, motion blue,
 * looks purple, control orange) plus teal/pink for scene/friend switching.
 */
let cartoonTheme: Blockly.Theme | null = null

export function getKidsBlockTheme() {
  cartoonTheme ??= Blockly.Theme.defineTheme('kidscoding-cartoon', {
  name: 'kidscoding-cartoon',
  base: Blockly.Themes.Classic,
  blockStyles: {
    kc_event: { colourPrimary: '#ffab19', colourSecondary: '#ffc861', colourTertiary: '#cf8b17', hat: 'cap' },
    kc_event_click: { colourPrimary: '#ff8c1a', colourSecondary: '#ffb366', colourTertiary: '#d9700f', hat: 'cap' },
    kc_motion: { colourPrimary: '#4c97ff', colourSecondary: '#7db5ff', colourTertiary: '#3373cc' },
    kc_looks: { colourPrimary: '#3fbf6a', colourSecondary: '#74d494', colourTertiary: '#2b9a51' },
    kc_scene: { colourPrimary: '#9966ff', colourSecondary: '#b994ff', colourTertiary: '#774dcb' },
    kc_friend: { colourPrimary: '#ff6680', colourSecondary: '#ff94a6', colourTertiary: '#d94a63' },
    kc_item: { colourPrimary: '#cf63cf', colourSecondary: '#e08fe0', colourTertiary: '#a63fa6' },
    kc_control: { colourPrimary: '#0fbdbd', colourSecondary: '#5cd6d6', colourTertiary: '#0b9696' },
  },
  componentStyles: {
    workspaceBackgroundColour: '#ffffff',
    flyoutBackgroundColour: '#f4f8ff',
    flyoutOpacity: 1,
    scrollbarColour: '#c9d6ea',
    scrollbarOpacity: 0.8,
  },
  fontStyle: { family: '"PingFang SC","Microsoft YaHei",sans-serif', weight: '700', size: 13 },
  })
  return cartoonTheme
}

/**
 * V3 Scratch 3 风格主题变体（视觉契约 §6）：在默认卡通主题基础上把
 * 事件改 #FFBF00、外观改紫 #9966FF、控制改橙 #FFAB19（与 Scratch 3 的
 * 分类色一致）；运动蓝、场景、朋友、物品与默认主题相同。仅供明确选择
 * 变体的课节样板使用，默认主题（getKidsBlockTheme）一字不变。
 */
let scratchTheme: Blockly.Theme | null = null

export function getScratchBlockTheme() {
  scratchTheme ??= Blockly.Theme.defineTheme('kidscoding-scratch-v3', {
    name: 'kidscoding-scratch-v3',
    base: Blockly.Themes.Classic,
    blockStyles: {
      kc_event: { colourPrimary: '#ffbf00', colourSecondary: '#ffd34d', colourTertiary: '#d9a400', hat: 'cap' },
      kc_event_click: { colourPrimary: '#ff8c1a', colourSecondary: '#ffb366', colourTertiary: '#d9700f', hat: 'cap' },
      kc_motion: { colourPrimary: '#4c97ff', colourSecondary: '#7db5ff', colourTertiary: '#3373cc' },
      kc_looks: { colourPrimary: '#9966ff', colourSecondary: '#b994ff', colourTertiary: '#774dcb' },
      kc_scene: { colourPrimary: '#9966ff', colourSecondary: '#b994ff', colourTertiary: '#774dcb' },
      kc_friend: { colourPrimary: '#ff6680', colourSecondary: '#ff94a6', colourTertiary: '#d94a63' },
      kc_item: { colourPrimary: '#cf63cf', colourSecondary: '#e08fe0', colourTertiary: '#a63fa6' },
      kc_control: { colourPrimary: '#ffab19', colourSecondary: '#ffc861', colourTertiary: '#cf8b17' },
    },
    componentStyles: {
      workspaceBackgroundColour: '#ffffff',
      flyoutBackgroundColour: '#f4f8ff',
      flyoutOpacity: 1,
      scrollbarColour: '#c9d6ea',
      scrollbarOpacity: 0.8,
    },
    fontStyle: { family: '"PingFang SC","Microsoft YaHei",sans-serif', weight: '700', size: 13 },
  })
  return scratchTheme
}

let isRegistered = false

const KIDS_BLOCK_DEFINITIONS = [
    {
      type: 'when_start',
      message0: '%1 ' + kidsBlockLabels.when_start,
      args0: [{ type: 'field_image', src: ICONS.flag, width: 22, height: 22, alt: '' }],
      nextStatement: null,
      style: 'kc_event',
    },
    {
      type: 'when_clicked',
      message0: '%1 ' + kidsBlockLabels.when_clicked,
      args0: [{ type: 'field_image', src: ICONS.hand, width: 22, height: 22, alt: '' }],
      nextStatement: null,
      style: 'kc_event_click',
    },
    {
      type: 'move_right',
      message0: '%1 %2',
      args0: [
        { type: 'field_image', src: ICONS.arrow, width: 22, height: 22, alt: '' },
        { type: 'field_label_serializable', name: BLOCK_LABEL_FIELD, text: kidsBlockLabels.move_right },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      type: 'say_line',
      message0: '%1 ' + kidsBlockLabels.say_line,
      args0: [{ type: 'field_image', src: ICONS.bubble, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_looks',
    },
    {
      type: 'switch_scene',
      message0: '%1 ' + kidsBlockLabels.switch_scene,
      args0: [{ type: 'field_image', src: ICONS.picture, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_scene',
    },
    {
      type: 'switch_character',
      message0: '%1 ' + kidsBlockLabels.switch_character,
      args0: [{ type: 'field_image', src: ICONS.swap, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_friend',
    },
    {
      type: 'repeat_twice',
      message0: '%1 %2',
      args0: [
        { type: 'field_image', src: ICONS.repeat, width: 22, height: 22, alt: '' },
        { type: 'field_label_serializable', name: BLOCK_LABEL_FIELD, text: kidsBlockLabels.repeat_twice },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_control',
    },
    {
      // SYS-107: a real loop — the blocks inside its mouth run N times.
      type: 'repeat_times',
      message0: '%1 %2 %3 次',
      args0: [
        { type: 'field_image', src: ICONS.repeat, width: 22, height: 22, alt: '' },
        { type: 'field_label_serializable', name: BLOCK_LABEL_FIELD, text: kidsBlockLabels.repeat_times },
        { type: 'field_dropdown', name: 'TIMES', options: REPEAT_TIMES_OPTIONS.map(n => [String(n), String(n)]) },
      ],
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_control',
    },
  // SYS-106 grid path-finding blocks (G0 direction / path_obstacles)
    {
      type: 'move_up',
      message0: '%1 ' + kidsBlockLabels.move_up,
      args0: [{ type: 'field_image', src: ICONS.arrowUp, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      type: 'move_down',
      message0: '%1 ' + kidsBlockLabels.move_down,
      args0: [{ type: 'field_image', src: ICONS.arrowDown, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      type: 'move_left',
      message0: '%1 ' + kidsBlockLabels.move_left,
      args0: [{ type: 'field_image', src: ICONS.arrowLeft, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      type: 'move_right_cell',
      message0: '%1 ' + kidsBlockLabels.move_right_cell,
      args0: [{ type: 'field_image', src: ICONS.arrow, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      type: 'move_forward',
      message0: '%1 ' + kidsBlockLabels.move_forward,
      args0: [{ type: 'field_image', src: ICONS.forward, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      type: 'turn_left',
      message0: '%1 ' + kidsBlockLabels.turn_left,
      args0: [{ type: 'field_image', src: ICONS.turnLeft, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      type: 'turn_right',
      message0: '%1 ' + kidsBlockLabels.turn_right,
      args0: [{ type: 'field_image', src: ICONS.turnRight, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      // G0-U3-L03: water the flower pot on the current cell.
      type: 'water_plant',
      message0: '%1 ' + kidsBlockLabels.water_plant,
      args0: [{ type: 'field_image', src: ICONS.water, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_looks',
    },
    {
      // G0-U3-L02: hop two cells forward, over a puddle.
      type: 'jump_forward',
      message0: '%1 ' + kidsBlockLabels.jump_forward,
      args0: [{ type: 'field_image', src: ICONS.jump, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      // G0-U3: leave a red / blue footprint on the fox's cell.
      type: 'stamp_red',
      message0: '%1 ' + kidsBlockLabels.stamp_red,
      args0: [{ type: 'field_image', src: ICONS.pawRed, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_item',
    },
    {
      type: 'stamp_blue',
      message0: '%1 ' + kidsBlockLabels.stamp_blue,
      args0: [{ type: 'field_image', src: ICONS.pawBlue, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_item',
    },
    {
      type: 'pick_key',
      message0: '%1 ' + kidsBlockLabels.pick_key,
      args0: [{ type: 'field_image', src: ICONS.key, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_item',
    },
    {
      type: 'open_door',
      message0: '%1 ' + kidsBlockLabels.open_door,
      args0: [{ type: 'field_image', src: ICONS.door, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_item',
    },
    // G0-U2 (Hark A): event-stage blocks — the bell message and per-character actions.
    {
      type: 'when_bell',
      message0: '%1 ' + kidsBlockLabels.when_bell,
      args0: [{ type: 'field_image', src: ICONS.bell, width: 22, height: 22, alt: '' }],
      nextStatement: null,
      style: 'kc_event',
    },
    {
      type: 'wake_up',
      message0: '%1 ' + kidsBlockLabels.wake_up,
      args0: [{ type: 'field_image', src: ICONS.sun, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_looks',
    },
    {
      type: 'say_hello',
      message0: '%1 ' + kidsBlockLabels.say_hello,
      args0: [{ type: 'field_image', src: ICONS.bubble, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_looks',
    },
    {
      type: 'show_surprise',
      message0: '%1 ' + kidsBlockLabels.show_surprise,
      args0: [{ type: 'field_image', src: ICONS.star, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_looks',
    },
    {
      type: 'enter_stage',
      message0: '%1 ' + kidsBlockLabels.enter_stage,
      args0: [{ type: 'field_image', src: ICONS.swap, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_friend',
    },
    {
      type: 'raise_flag',
      message0: '%1 ' + kidsBlockLabels.raise_flag,
      args0: [{ type: 'field_image', src: ICONS.flag, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_item',
    },
    {
      type: 'fall_down',
      message0: '%1 ' + kidsBlockLabels.fall_down,
      args0: [{ type: 'field_image', src: ICONS.arrowDown, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_item',
    },
    {
      // G0-U3-L04: a firefly lights up / goes dark.
      type: 'glow_on',
      message0: '%1 ' + kidsBlockLabels.glow_on,
      args0: [{ type: 'field_image', src: ICONS.glowOn, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_looks',
    },
    {
      type: 'glow_off',
      message0: '%1 ' + kidsBlockLabels.glow_off,
      args0: [{ type: 'field_image', src: ICONS.glowOff, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_looks',
    },
    {
      type: 'send_bell',
      message0: '%1 ' + kidsBlockLabels.send_bell,
      args0: [{ type: 'field_image', src: ICONS.bell, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_control',
    },
    {
      // G0-U3-L06: a drum beat (real Web Audio sound on the V3 stage) and a jump, placed in the
      // existing looks / motion categories (no new category colour without visual approval).
      type: 'drum_beat',
      message0: '%1 ' + kidsBlockLabels.drum_beat,
      args0: [{ type: 'field_image', src: ICONS.drum, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_looks',
    },
    {
      type: 'jump',
      message0: '%1 ' + kidsBlockLabels.jump,
      args0: [{ type: 'field_image', src: ICONS.jump, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    // OPS-060 G0-U4: a real condition with two statement branches. The dropdown
    // chooses which fact about the live level to test (front cell, bridge, light,
    // pinecones, key); both branches are ordinary block sequences.
    {
      type: 'if_else',
      message0: '%1 %2',
      args0: [
        { type: 'field_image', src: ICONS.repeat, width: 22, height: 22, alt: '' },
        {
          type: 'field_dropdown',
          name: 'CONDITION',
          options: [
            ['前面没有石头和水', 'front_clear'],
            ['木桥已经放下', 'bridge_open'],
            ['信号灯是绿色的', 'signal_green'],
            ['脚下有松果', 'pinecone_here'],
            ['松果已经捡够', 'pinecones_done'],
            ['手里有钥匙', 'has_key'],
          ],
        },
      ],
      message1: '就 %1',
      args1: [{ type: 'input_statement', name: 'THEN' }],
      message2: '否则 %1',
      args2: [{ type: 'input_statement', name: 'ELSE' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_control',
    },
    {
      type: 'pull_lever',
      message0: '%1 ' + kidsBlockLabels.pull_lever,
      args0: [{ type: 'field_image', src: OPS060_ICONS.lever, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_item',
    },
    {
      type: 'pick_pinecone',
      message0: '%1 ' + kidsBlockLabels.pick_pinecone,
      args0: [{ type: 'field_image', src: OPS060_ICONS.pinecone, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_item',
    },
    {
      type: 'press_signal',
      message0: '%1 ' + kidsBlockLabels.press_signal,
      args0: [{ type: 'field_image', src: OPS060_ICONS.signal, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_control',
    },
    /* ------------------------------------------------------------------ */
    /* RELEASE-105 G1 story classroom blocks.                             */
    /* New type ids only: old courses keep their exact block visuals and  */
    /* untouched serialisation. The story runtime owns their semantics.   */
    /* ------------------------------------------------------------------ */
    {
      type: 'story_switch_scene',
      message0: '%1 ' + kidsBlockLabels.story_switch_scene + ' %2',
      args0: [
        { type: 'field_image', src: ICONS.picture, width: 22, height: 22, alt: '' },
        { type: 'field_dropdown', name: 'SCENE', options: [
          ['白天森林', 'forest'], ['夜晚森林', 'night_forest'], ['树屋', 'treehouse'],
          ['雪山', 'snow_mountain'], ['河边', 'riverbank'], ['山洞', 'cave'],
        ] },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_scene',
    },
    {
      type: 'story_enter',
      message0: '%1 ' + kidsBlockLabels.story_enter + ' %2',
      args0: [
        { type: 'field_image', src: ICONS.swap, width: 22, height: 22, alt: '' },
        { type: 'field_dropdown', name: 'SIDE', options: [['从左边', 'left'], ['从右边', 'right']] },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_friend',
    },
    {
      type: 'story_exit',
      message0: '%1 向 %2 ' + kidsBlockLabels.story_exit,
      args0: [
        { type: 'field_image', src: ICONS.arrow, width: 22, height: 22, alt: '' },
        { type: 'field_dropdown', name: 'SIDE', options: [['左边', 'left'], ['右边', 'right']] },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_friend',
    },
    {
      type: 'story_subtitle',
      message0: '%1 ' + kidsBlockLabels.story_subtitle,
      args0: [{ type: 'field_image', src: ICONS.bubble, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_looks',
    },
    {
      type: 'story_narrate',
      message0: '%1 ' + kidsBlockLabels.story_narrate,
      args0: [{ type: 'field_image', src: ICONS.bubble, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_looks',
    },
    {
      type: 'story_set_x',
      message0: '%1 ' + kidsBlockLabels.story_set_x + ' %2',
      args0: [
        { type: 'field_image', src: ICONS.arrow, width: 22, height: 22, alt: '' },
        { type: 'field_dropdown', name: 'X', options: [-80, -60, -40, -20, 0, 20, 40, 60, 80].map((n) => [String(n), String(n)]) },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      type: 'story_change_x',
      message0: '%1 ' + kidsBlockLabels.story_change_x + ' %2',
      args0: [
        { type: 'field_image', src: ICONS.arrow, width: 22, height: 22, alt: '' },
        { type: 'field_dropdown', name: 'DX', options: ['-40', '-20', '20', '40', '80'].map((n) => [n, n]) },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      type: 'story_set_y',
      message0: '%1 ' + kidsBlockLabels.story_set_y + ' %2',
      args0: [
        { type: 'field_image', src: ICONS.arrowUp, width: 22, height: 22, alt: '' },
        { type: 'field_dropdown', name: 'Y', options: [0, 20, 40, 60, 80].map((n) => [String(n), String(n)]) },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      type: 'story_change_y',
      message0: '%1 ' + kidsBlockLabels.story_change_y + ' %2',
      args0: [
        { type: 'field_image', src: ICONS.arrowUp, width: 22, height: 22, alt: '' },
        { type: 'field_dropdown', name: 'DY', options: ['-40', '-20', '20', '40', '80'].map((n) => [n, n]) },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      type: 'story_set_rotation',
      message0: '%1 ' + kidsBlockLabels.story_set_rotation + ' %2',
      args0: [
        { type: 'field_image', src: ICONS.turnRight, width: 22, height: 22, alt: '' },
        { type: 'field_dropdown', name: 'DEG', options: [['东（右）', '0'], ['北（上）', '90'], ['西（左）', '180'], ['南（下）', '270']] },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      type: 'story_turn',
      message0: '%1 ' + kidsBlockLabels.story_turn + ' %2',
      args0: [
        { type: 'field_image', src: ICONS.turnLeft, width: 22, height: 22, alt: '' },
        // OPS-078: +90 turns toward north (counter-clockwise positive, see
        // story-field-specs TURNS) — it is a LEFT turn. Keep the values;
        // only the labels move, mirroring STORY_FIELD_SPECS.
        { type: 'field_dropdown', name: 'DEG', options: [['向左 90°', '90'], ['向右 90°', '-90']] },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      type: 'story_set_speed',
      message0: '%1 ' + kidsBlockLabels.story_set_speed + ' %2',
      args0: [
        { type: 'field_image', src: ICONS.forward, width: 22, height: 22, alt: '' },
        { type: 'field_dropdown', name: 'SPEED', options: [['慢（1 格）', '1'], ['中（2 格）', '2'], ['快（4 格）', '4']] },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      type: 'story_move_forward',
      message0: '%1 ' + kidsBlockLabels.story_move_forward + ' %2',
      args0: [
        { type: 'field_image', src: ICONS.forward, width: 22, height: 22, alt: '' },
        { type: 'field_dropdown', name: 'STEPS', options: ['20', '40', '60', '80'].map((n) => [`${n} 步`, n]) },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_motion',
    },
    {
      type: 'story_wait',
      message0: '%1 ' + kidsBlockLabels.story_wait + ' %2',
      args0: [
        { type: 'field_image', src: ICONS.repeat, width: 22, height: 22, alt: '' },
        { type: 'field_dropdown', name: 'MS', options: [['0.5 秒', '500'], ['1 秒', '1000'], ['2 秒', '2000']] },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_control',
    },
    {
      type: 'story_parallel',
      message0: '%1 ' + kidsBlockLabels.story_parallel,
      args0: [{ type: 'field_image', src: ICONS.repeat, width: 22, height: 22, alt: '' }],
      message1: '狐狸：%1',
      args1: [{ type: 'input_statement', name: 'DO_A' }],
      message2: '兔子：%1',
      args2: [{ type: 'input_statement', name: 'DO_B' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_control',
    },
    {
      type: 'story_if',
      message0: '%1 ' + kidsBlockLabels.story_if + ' %2',
      args0: [
        { type: 'field_image', src: ICONS.flag, width: 22, height: 22, alt: '' },
        { type: 'field_dropdown', name: 'CONDITION', options: [
          ['拿到了钥匙', 'has_key'], ['分数至少 3', 'score_3'], ['刚刚撞到障碍', 'collided'],
          ['选择了河边', 'choice_river'], ['现在是夜晚', 'scene_night'], ['宝箱被点击过', 'clicked'],
        ] },
      ],
      message1: '就 %1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      message2: '否则 %1',
      args2: [{ type: 'input_statement', name: 'ELSE' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_control',
    },
    {
      type: 'story_set_var',
      message0: '%1 ' + kidsBlockLabels.story_set_var + ' %2 为 %3',
      args0: [
        { type: 'field_image', src: ICONS.star, width: 22, height: 22, alt: '' },
        { type: 'field_dropdown', name: 'VAR', options: [['钥匙', 'hasKey'], ['分数', 'score'], ['场景模式', 'sceneMode'], ['选择', 'choice']] },
        { type: 'field_dropdown', name: 'VALUE', options: [
          ['是', 'true'], ['否', 'false'], ['0', '0'], ['1', '1'], ['3', '3'], ['5', '5'],
          ['白天', 'day'], ['夜晚', 'night'], ['河边', 'river'], ['山坡', 'hill'],
        ] },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_item',
    },
    {
      type: 'story_change_var',
      message0: '%1 ' + kidsBlockLabels.story_change_var + ' %2 %3',
      args0: [
        { type: 'field_image', src: ICONS.star, width: 22, height: 22, alt: '' },
        { type: 'field_dropdown', name: 'VAR', options: [['分数', 'score']] },
        { type: 'field_dropdown', name: 'DELTA', options: [['+1', '1'], ['-1', '-1']] },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_item',
    },
    {
      type: 'story_pick_star',
      message0: '%1 ' + kidsBlockLabels.story_pick_star,
      args0: [{ type: 'field_image', src: ICONS.star, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_item',
    },
    {
      type: 'story_pick_key',
      message0: '%1 ' + kidsBlockLabels.story_pick_key,
      args0: [{ type: 'field_image', src: ICONS.key, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_item',
    },
    {
      type: 'story_open_door',
      message0: '%1 ' + kidsBlockLabels.story_open_door,
      args0: [{ type: 'field_image', src: ICONS.door, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_item',
    },
    {
      type: 'story_announce',
      message0: '%1 ' + kidsBlockLabels.story_announce,
      args0: [{ type: 'field_image', src: ICONS.bell, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_looks',
    },
    {
      type: 'story_apply_scene_mode',
      message0: '%1 ' + kidsBlockLabels.story_apply_scene_mode,
      args0: [{ type: 'field_image', src: ICONS.sun, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_scene',
    },
    {
      type: 'story_open_chest',
      message0: '%1 ' + kidsBlockLabels.story_open_chest,
      args0: [{ type: 'field_image', src: ICONS.door, width: 22, height: 22, alt: '' }],
      previousStatement: null,
      nextStatement: null,
      style: 'kc_item',
    },
]

export function registerKidsBlocks() {
  if (isRegistered) {
    return
  }

  Blockly.defineBlocksWithJsonArray(KIDS_BLOCK_DEFINITIONS)

  isRegistered = true
}

/**
 * UX-203: toolbox categories group the kids blocks by their theme style, so
 * the workspace toolbox shows one coloured category per family instead of a
 * flat flyout. The style map is derived from the block definitions above,
 * never hand-copied, so a new block lands in its category automatically.
 */
const KIDS_BLOCK_STYLE_BY_TYPE: Record<string, string> = Object.fromEntries(
  KIDS_BLOCK_DEFINITIONS.map((definition) => [definition.type, definition.style]),
)

export type KidsToolboxCategory = { name: string; colour: string; types: string[] }

const KIDS_TOOLBOX_CATEGORIES: Array<{ name: string; colour: string; styles: string[] }> = [
  { name: '开始', colour: '#ffab19', styles: ['kc_event', 'kc_event_click'] },
  { name: '移动', colour: '#4c97ff', styles: ['kc_motion'] },
  { name: '说话', colour: '#3fbf6a', styles: ['kc_looks'] },
  { name: '场景', colour: '#9966ff', styles: ['kc_scene'] },
  { name: '朋友', colour: '#ff6680', styles: ['kc_friend'] },
  { name: '物品', colour: '#cf63cf', styles: ['kc_item'] },
  { name: '控制', colour: '#0fbdbd', styles: ['kc_control'] },
]

/**
 * V3（视觉契约 §6）Scratch 3 风格分类色覆盖：事件 #FFBF00、外观（说话）
 * #9966FF、控制 #FFAB19（运动 #4C97FF 与现行一致，不在覆盖内）。仅在
 * 采用 Scratch 主题变体的课节样板中使用，默认主题与分类色不变，避免
 * 全站积木配色在未经视觉验收时被一并改动。
 */
export const SCRATCH_CATEGORY_COLOURS: Record<string, string> = {
  开始: '#ffbf00',
  说话: '#9966ff',
  控制: '#ffab19',
}

export function buildKidsToolboxCategories(
  allowedBlocks: string[],
  colourOverrides?: Record<string, string>,
): KidsToolboxCategory[] {
  const grouped = KIDS_TOOLBOX_CATEGORIES.map((category) => ({
    name: category.name,
    colour: colourOverrides?.[category.name] ?? category.colour,
    types: allowedBlocks.filter((type) => category.styles.includes(KIDS_BLOCK_STYLE_BY_TYPE[type] ?? '')),
  })).filter((category) => category.types.length > 0)
  // A lesson allowing a block this file does not define yet keeps it usable
  // (and visible) instead of silently dropping it from the toolbox.
  const unknown = allowedBlocks.filter((type) => !(type in KIDS_BLOCK_STYLE_BY_TYPE))
  if (unknown.length > 0) {
    grouped.push({ name: '更多', colour: '#6f7d92', types: unknown })
  }
  return grouped
}

