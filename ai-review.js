/** A teacher-approved external AI may generate an answer. This module never sends data. */
const numericRule = /^-?\d+(?:[,.]\d+)?$/u;
const clean = (x,limit) => typeof x === 'string' ? x.trim().slice(0,limit) : '';
const esc = x => String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const schema = {
  9: {
    title: 'Плотность и плавучесть',
    conditions: [
      ['Длина ребра','см']
    ],
    readings: [
      ['Объём','см³'],['Масса','г'],['Плотность материала','г/см³']
    ],
    question: 'Проверь, меняется ли плотность при изменении размера, если материал один и тот же. Сравни числа с плотностью воды, равной 1 г/см³, и объясни, что можно сказать о плавучести в этой модели. Названия материалов не переданы: не угадывай их.'
  },
  10: {
    title: 'Наклонный желоб и путь шарика',
    conditions: [
      ['Высота верхнего края желоба над столом','см']
    ],
    readings: [
      ['Путь по столу','см'],['Время движения по столу','с']
    ],
    question: 'Сопоставь высоту желоба и путь шарика по столу (после съезда с желоба, а не с начала движения). Если высоты различаются, сравни два конкретных опыта и предложи вывод.'
  }
};
export function collectNumericTrials(entry) {
  const format=schema[entry?.id];
  if(!format||!Array.isArray(entry.trials))return [];
  const extract=(source,fields)=>fields.flatMap(([label,unit])=>{
    const row=Array.isArray(source)?source.find(c=>c?.label===label):null;
    const raw=typeof row?.value==='string'?row.value.trim():'';
    if(!raw.endsWith(' '+unit))return [];
    const amount=raw.slice(0,-unit.length-1).replace(/[\s\u00a0\u202f]/gu,'');
    if(amount.length>24||!numericRule.test(amount)||!Number.isFinite(Number(amount.replace(',','.'))))return [];
    return [{label,value:`${amount} ${unit}`}];
  });
  return entry.trials.map((trial,index)=>({
    number:index+1,
    conditions:extract(trial?.conditions,format.conditions),
    readings:extract(trial?.measurements,format.readings)
  })).filter(trial=>trial.conditions.length===format.conditions.length&&trial.readings.length===format.readings.length).slice(-8);
}
function buildPrompt(id,data){
  const scene=schema[id];
  const lines=data.map(t=>`Опыт ${t.number}: ${[...t.conditions,...t.readings].map(x=>`${x.label}: ${x.value}`).join('; ')}.`);
  return [
    `Мы проверяем результаты учебной модели для 6 класса. Тема: ${scene.title}.`,
    ...lines,
    scene.question,
    'Дай короткий ответ для шестиклассника. Укажи номера опытов и числа, на которые опираешься. Отдели наблюдение в модели от объяснения. Если данных недостаточно, скажи, какого сравнения не хватает. Не придумывай новых измерений.'
  ].join('\n');
}
const verdicts={supported:'Подтверждается данными',partial:'Подтверждается частично',unsupported:'Не подтверждается данными',insufficient:'По этим опытам не решить'};
export function mountAiReview(host,{entries,state,save}){
  if(!host)return;
  const available=[9,10].map(id=>{
    const data=collectNumericTrials((entries||[]).find(e=>e.id===id));return {id,data};
  }).filter(x=>x.data.length>=2);
  if(!available.length){
    host.innerHTML='<p class="info-feedback">Чтобы проверить внешний ответ нейросети, сохраните вывод в атласе на станции №9 или №10. В запрос попадут только числа из минимум двух опытов.</p>';
    return;
  }
  const old=state.aiReview;
  let current=available.find(x=>x.id===old?.stationId)||available[0];
  const drafts=new Map();
  if(old&&available.some(x=>x.id===old.stationId))drafts.set(old.stationId,old);
  host.innerHTML='<div class="info-grid"><p class="info-feedback">Это часть работы с настоящей внешней нейросетью, а не чат с ЛУМОЙ. Передайте запрос учителю или с его разрешения вставьте его вручную в согласованный сервис. Для этого задания не нужно регистрироваться. Этот сайт ничего не отправляет. В запросе только числа из журнала, без имён, названия команды и ваших текстов.</p><label class="info-field">Станция для проверки<select data-ai-station>'+available.map(x=>'<option value="'+x.id+'"'+(x.id===current.id?' selected':'')+'>№'+x.id+' · '+esc(schema[x.id].title)+'</option>').join('')+'</select></label><div data-ai-work></div></div>';
  const station=host.querySelector('[data-ai-station]');
  const work=host.querySelector('[data-ai-work]');
  function draw(){
    const d=drafts.get(current.id)||{};
    const prompt=buildPrompt(current.id,current.data);
    const facts=current.data.flatMap(t=>t.readings.map((r,i)=>({trial:t.number,key:`${t.number}:${i}`,...r})));
    const samePrompt=d.prompt===prompt || d.prompt===undefined;
    const restoreFact = samePrompt ? facts.find(x=>x.key===(d.evidence?.key||d.fact)) : null;
    const note=d.prompt && !samePrompt?'<p class="info-feedback">Список опытов изменился. Если используете сохранённый ответ, получите новый по текущему запросу и выберите опору в журнале заново.</p>':'';
    work.innerHTML=`<form class="info-grid" data-ai-form>
      <label class="info-field">1. Запрос без личных данных<textarea data-ai-prompt rows="8" readonly>${esc(prompt)}</textarea></label>
      <div class="info-action"><button type="button" class="button-secondary" data-ai-copy>Скопировать запрос</button> <button type="button" class="button-secondary" data-ai-download>Скачать запрос · TXT</button></div>
      <p class="info-feedback" data-ai-copy-status role="status"></p>
      ${note}
      <label class="info-field">2. Вставьте фактический ответ внешней нейросети<textarea data-ai-answer rows="5" maxlength="4000" required placeholder="Вставьте ответ, полученный в сервисе, без личных данных">${esc(d.answer)}</textarea></label>
      <label class="info-field">3. Ваш вердикт<select data-ai-verdict required><option value="">Выберите</option>${Object.entries(verdicts).map(([v,label])=>`<option value="${v}" ${d.verdict===v?'selected':''}>${esc(label)}</option>`).join('')}</select></label>
      <label class="info-field">Числовой результат, на который вы опираетесь<select data-ai-fact required><option value="">Выберите запись</option>${facts.map(x=>`<option value="${x.key}" ${x.key===restoreFact?.key?'selected':''}>Опыт ${x.trial} · ${esc(x.label)}: ${esc(x.value)}</option>`).join('')}</select></label>
      <label class="info-field">4. Обоснуйте проверку<textarea data-ai-critique rows="4" maxlength="1500" required placeholder="Что именно утверждает нейросеть? Какие число и условие опыта подтверждают или опровергают её ответ?">${esc(d.critique)}</textarea></label>
      <p class="small">Напишите своими словами 1–3 предложения; укажите число или сравнение. Ответ нейросети и проверка остаются в этом браузере, пока вы сами не выгрузите атлас.</p>
      <button type="submit" class="button-primary">Сохранить проверку в атлас</button>
      <p class="info-feedback" data-ai-feedback role="status">${samePrompt && d.savedAt?'Проверка этой станции сохранена.':''}</p>
    </form>`;
    const form=work.querySelector('[data-ai-form]');
    const promptBox=form.querySelector('[data-ai-prompt]');
    const status=form.querySelector('[data-ai-copy-status]');
    const answer=form.querySelector('[data-ai-answer]');
    const critique=form.querySelector('[data-ai-critique]');
    const fact=form.querySelector('[data-ai-fact]');
    const verdict=form.querySelector('[data-ai-verdict]');
    form.querySelector('[data-ai-copy]').onclick=async()=>{
      try{await navigator.clipboard.writeText(prompt);status.textContent='Запрос скопирован. Передайте его учителю или вставьте вручную в согласованный сервис.';}
      catch{promptBox.focus();promptBox.select();status.textContent='Запрос выделен. Скопируйте его с клавиатуры или скачайте текст.';}
    };
    form.querySelector('[data-ai-download]').onclick=()=>{
      const u=URL.createObjectURL(new Blob([prompt+'\n'],{type:'text/plain;charset=utf-8'}));
      const a=document.createElement('a');a.href=u;a.download=`zapros-stantsiya-${current.id}.txt`;a.click();setTimeout(()=>URL.revokeObjectURL(u),1500);
      status.textContent='Текст запроса подготовлен. Сайт его никуда не отправляет.';
    };
    function capture(){
      drafts.set(current.id,{...d,savedAt:undefined,prompt,answer:answer.value,verdict:verdict.value,fact:fact.value,evidence:facts.find(x=>x.key===fact.value),critique:critique.value});
    }
    form.oninput=event=>{event.target.setCustomValidity?.('');capture();};
    form.onsubmit=event=>{
      event.preventDefault();
      const output=clean(answer.value,4000), reason=clean(critique.value,1500), evidence=facts.find(x=>x.key===fact.value);
      if(output.length<12){answer.setCustomValidity('Вставьте фактический ответ внешней нейросети.');answer.reportValidity();return;}
      if(!evidence||!Object.hasOwn(verdicts,verdict.value))return;
      if(reason.length<40||!/[а-яёa-z]/iu.test(reason)||!/[0-9]/u.test(reason)||reason===output){
        critique.setCustomValidity('Добавьте собственное обоснование (не менее 40 знаков) с числом из опыта.');
        critique.reportValidity();return;
      }
      const saved={stationId:current.id,prompt,answer:output,verdict:verdict.value,verdictLabel:verdicts[verdict.value],evidence,critique:reason,savedAt:new Date().toISOString()};
      state.aiReview=saved;
      drafts.set(current.id,saved);
      const feedback=form.querySelector('[data-ai-feedback]');
      feedback.textContent=save()?'Проверка сохранена в атласе этого браузера.':'Проверка доступна до закрытия страницы. Выгрузите атлас.';
    };
  }
  station.onchange=()=>{current=available.find(x=>x.id===Number(station.value))||available[0];draw();};
  draw();
}
