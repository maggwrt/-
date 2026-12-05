// The same display expressions on the 3D model and on the station terminals.
export const faces = {
  curious:   {eyes:'M31 33v10 M69 33v10', mouth:'M44 60q6 5 12 0', color:'#b6f4d6', label:'Любопытство'},
  thinking:  {eyes:'M31 35v7 M69 32v10', mouth:'M45 61h10', marks:'M24 28l11-3 M65 25l11 3', color:'#c7e4ff', label:'Задумался'},
  surprised: {eyes:'M31 31v14 M69 31v14', mouth:'M54 61a4 5 0 1 1-8 0 4 5 0 1 1 8 0', marks:'M25 25q6-4 12 0 M63 25q6-4 12 0', color:'#ffedab', label:'Удивление'},
  happy:     {eyes:'M24 40q7-11 14 0 M62 40q7-11 14 0', mouth:'M43 57q7 12 14 0', marks:'M18 49h4 M78 49h4', color:'#b6f4d6', label:'Радость'},
  uncertain: {eyes:'M31 35v8 M69 36v5', mouth:'M44 62q4-5 12-1', marks:'M24 27l11 3 M64 29l11-3', color:'#ffe2ae', label:'Сомнение'},
  sleepy:    {eyes:'M24 40h14 M62 40h14', mouth:'M46 59h8', color:'#a1bba8', label:'Ожидание связи'}
};
export function facePaths(key) {
  const {eyes,mouth,marks,color}=faces[key]??faces.curious;
  return `<g fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round"><path class="luma-eyes" d="${eyes}" stroke-width="6"/><path d="${mouth}" stroke-width="3"/>${marks?`<path d="${marks}" stroke-width="2.4"/>`:''}</g>`;
}
