// Sparky sends the same greeting from his workbench and from the lighthouse.
export const pipCode = ['short','short','long'];
export const longPressMs = 400;
export const flashType = ms => ms < longPressMs ? 'short' : 'long';
export const flashMs = type => type==='short' ? 220 : 850;
export const signalWords = code => code.map(t=>t==='short'?'Tap':'Hold').join(' · ');

// All three-flash patterns with both a tap and a hold. A new round always
// asks for a different reply, even when the random choice is the same.
export function newSignal(previous){
  const choices=[];
  for(let mask=1;mask<7;mask++){
    const code=[4,2,1].map(bit=>mask&bit?'long':'short');
    if(code.some((t,i)=>previous[i]!==t))choices.push(code);
  }
  return choices[Math.floor(Math.random()*choices.length)];
}

// Keep the longest usable start of the signal. With three taps, the last
// two are still a good pair. There is no time limit between presses.
export function nextFlash(code,count,type){
  if(type===code[count])return {count:count+1,note:''};
  const sent=[...code.slice(0,count),type];
  while(sent.length){
    if(sent.every((t,i)=>code[i]===t))break;
    sent.shift();
  }
  const next=code[sent.length]==='long'?'Hold until “Let go”.':'Try a quick tap.';
  return {count:sent.length,note:'That was a '+type+' flash. '+next};
}
