for(const box of document.querySelectorAll('.compareCV')){
 const slider=box.querySelector('input'),pair=box.querySelector('.comparePair');
 const button=box.querySelector('.cvFlip'),note=box.querySelector('.cvExplain'),initial=note.textContent;
 function reset(){slider.value=0;pair.style.transform='none'}
 slider.oninput=()=>{pair.style.transform='rotateY('+Number(slider.value)+'deg)'};
 box.querySelector('label button').onclick=reset;
 button.onclick=()=>{
 const after=box.dataset.step==='before';
 box.dataset.step=after?'after':'before';
 const counter=box.querySelector('.cvDemoLabel span:last-child');
 if(counter)counter.textContent=after?'02 / 02':'01 / 02';
 button.textContent=after?'← Show original resume':'Show improved resume →';
 note.textContent=after?'One column keeps roles and dates together. Clear headings make skills easy to find.':initial;
 reset();
 };
}
