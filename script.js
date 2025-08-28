// Simple, self-contained game logic (no frameworks).
// Game runs exactly 20 overs (120 balls). After last ball show results.

(function(){
  // game state
  const BASE_CAPACITY = 1200; // per section
  const SECTIONS = ['North','South','East','West'];
  const TOTAL_OVERS = 20;
  const BALLS_PER_OVER = 6;
  const INITIAL_CASH = 10000;

  let over = 0, ball = 0;
  let cash = INITIAL_CASH;
  let ticketPrice = 500;
  let staff = 5;
  let happiness = 70;
  let happinessSamples = [happiness];
  let filled = {North:0,South:0,East:0,West:0};
  let stalls = {Drinks:{stock:120,queue:0}, Snacks:{stock:120,queue:0}, Combo:{stock:80,queue:0}};
  let soldTotal = 0;

  // DOM refs
  const overLabel = document.getElementById('overLabel');
  const nextBtn = document.getElementById('nextBallBtn');
  const cashEl = document.getElementById('cash');
  const hapEl = document.getElementById('happiness');
  const occEl = document.getElementById('occupancy');
  const staffEl = document.getElementById('staff');
  const stadiumSeats = document.getElementById('stadiumSeats');
  const priceRange = document.getElementById('priceRange');
  const priceLabel = document.getElementById('priceLabel');
  const hireBtn = document.getElementById('hireBtn');
  const promoBtn = document.getElementById('promoBtn');
  const resultOverlay = document.getElementById('resultOverlay');
  const playAgainBtn = document.getElementById('playAgainBtn');

  // result DOM
  const resCash = document.getElementById('resCash');
  const resProfit = document.getElementById('resProfit');
  const resHap = document.getElementById('resHap');
  const resAttend = document.getElementById('resAttend');
  const resTickets = document.getElementById('resTickets');

  // init
  function init(){
    renderSeats();
    updateStats();
    attachEvents();
    updatePriceLabel();
    overLabel.innerText = over + '.' + ball;
  }

  function renderSeats(){
    stadiumSeats.innerHTML = '';
    SECTIONS.forEach(s => {
      const div = document.createElement('div');
      div.className = 'seatCard';
      div.innerHTML = `<div style="font-weight:700">${s} Stand</div><div style="color:rgba(255,255,255,0.8)"><span class="filled">${filled[s]}</span> / ${BASE_CAPACITY} seats</div>`;
      stadiumSeats.appendChild(div);
    });
  }

  function updateStats(){
    cashEl.innerText = '₹' + cash.toLocaleString('en-IN');
    hapEl.innerText = Math.round(happiness) + '/100';
    const totalCap = BASE_CAPACITY * SECTIONS.length;
    const occ = Math.round((soldTotal/totalCap)*100) || 0;
    occEl.innerText = occ + '%';
    staffEl.innerText = staff;
    priceLabel.innerText = '₹' + ticketPrice;
    document.querySelectorAll('.stall').forEach(el => {
      const key = el.getAttribute('data-key');
      el.querySelector('.stock').innerText = stalls[key].stock;
      el.querySelector('.queue').innerText = stalls[key].queue;
    });
  }

  // simple random helper
  function rand(min,max){ return Math.random()*(max-min)+min; }

  function sellTickets(){
    // demand influenced by price (higher price reduces demand)
    const baseDemand = 0.45;
    const priceFactor = Math.max(0.2, 1 - (ticketPrice - 500)/1000);
    let potential = Math.floor(rand(8,25) * baseDemand * priceFactor);
    // distribute to sections
    SECTIONS.forEach(s => {
      if(potential<=0) return;
      const space = BASE_CAPACITY - filled[s];
      if(space<=0) return;
      const alloc = Math.min(space, Math.max(0, Math.floor(potential * rand(0.15,0.4))));
      filled[s] += alloc;
      potential -= alloc;
      soldTotal += alloc;
    });
    return;
  }

  function sellFood(){
    const serviceSpeed = 1 + staff * 0.08;
    const nextStalls = JSON.parse(JSON.stringify(stalls));
    const drinksNeed = Math.floor(rand(4,12) * 0.5 * (1 + soldTotal/(BASE_CAPACITY*SECTIONS.length)));
    const snacksNeed = Math.floor(rand(3,10) * 0.4 * (1 + soldTotal/(BASE_CAPACITY*SECTIONS.length)));
    const comboNeed = Math.floor(rand(2,8) * 0.3 * (1 + soldTotal/(BASE_CAPACITY*SECTIONS.length)));

    function serve(key, need, price){
      const st = nextStalls[key];
      const serve = Math.min(st.stock, Math.min(need, Math.floor(serviceSpeed * rand(2,6))));
      st.stock -= serve;
      const unmet = Math.max(0, need - serve);
      st.queue = Math.min(999, st.queue + unmet - Math.floor(serviceSpeed));
      return serve * price;
    }

    const revenue = serve('Drinks', drinksNeed, 120) + serve('Snacks', snacksNeed, 150) + serve('Combo', comboNeed, 240);
    stalls = nextStalls;
    return revenue;
  }

  function updateHappiness(revenue){
    const queuePenalty = Math.max(0, (stalls.Drinks.queue + stalls.Snacks.queue + stalls.Combo.queue)/30 - staff*0.4);
    const pricePenalty = Math.max(0, (ticketPrice - 600)/50);
    const delta = Math.max(-8, Math.min(8, 50/40 - queuePenalty - pricePenalty + rand(-1,1)));
    happiness = Math.round(Math.max(0, Math.min(100, happiness + delta)));
    happinessSamples.push(happiness);
  }

  function advanceBall(){
    // if match already ended, ignore
    if(over >= TOTAL_OVERS && ball === 0){
      showResults();
      return;
    }

    // sell tickets & food, gain cash
    sellTickets();
    const foodRev = sellFood();

    // approximate ticket revenue
    const newSold = Object.values(filled).reduce((a,b)=>a+b,0);
    const ticketRevenue = Math.round(newSold * 0.03 * (ticketPrice/500)); // small proportional income for simplicity
    cash += Math.round(ticketRevenue + foodRev);

    updateHappiness(ticketRevenue + foodRev);
    renderSeats();
    updateStats();

    // advance ball/over with correct stop at 20 overs
    if(ball < BALLS_PER_OVER - 1){
      ball++;
    } else {
      // finishing an over
      ball = 0;
      over++;
    }

    overLabel.innerText = over + '.' + ball;

    // If we've now completed TOTAL_OVERS, show results
    if(over >= TOTAL_OVERS && ball === 0){
      // ensure we stop further play and show results
      showResults();
    }
  }

  function showResults(){
    // compute stats
    const totalTickets = soldTotal;
    const finalCash = cash;
    const profit = cash - INITIAL_CASH;
    const avgHap = Math.round(happinessSamples.reduce((a,b)=>a+b,0)/happinessSamples.length) || happiness;
    const attendance = soldTotal;

    resCash.innerText = '₹' + finalCash.toLocaleString('en-IN');
    resProfit.innerText = '₹' + profit.toLocaleString('en-IN');
    resHap.innerText = avgHap + ' / 100';
    resAttend.innerText = attendance.toLocaleString('en-IN');
    resTickets.innerText = totalTickets.toLocaleString('en-IN');

    // show overlay and play simple cheering sound (synth noise)
    resultOverlay.classList.remove('hidden');
    playCheer();
  }

  function playCheer(){
    try{
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 1.6, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for(let i=0;i<data.length;i++) data[i] = (Math.random()*2-1)*0.15 * (1 - i/data.length);
      const src = ctx.createBufferSource(); src.buffer = buffer; const g = ctx.createGain(); g.gain.value = 0.6;
      src.connect(g); g.connect(ctx.destination); src.start(0);
      setTimeout(()=>{ try{ src.stop(); }catch(e){} }, 1800);
    }catch(e){ /* ignore */ }
  }

  function resetGame(){
    // hide overlay
    resultOverlay.classList.add('hidden');
    // reset state
    over = 0; ball = 0; cash = INITIAL_CASH; ticketPrice = 500; staff = 5; happiness = 70;
    happinessSamples = [happiness];
    filled = {North:0,South:0,East:0,West:0};
    stalls = {Drinks:{stock:120,queue:0}, Snacks:{stock:120,queue:0}, Combo:{stock:80,queue:0}};
    soldTotal = 0;
    updateStats();
    renderSeats();
    overLabel.innerText = over + '.' + ball;
  }

  // attach DOM event handlers
  function attachEvents(){
    nextBtn.addEventListener('click', advanceBall);
    priceRange.addEventListener('input', function(){ ticketPrice = Number(this.value); updatePriceLabel(); });
    hireBtn.addEventListener('click', function(){ if(cash >= 800){ cash -= 800; staff += 1; updateStats(); } });
    promoBtn.addEventListener('click', function(){ if(cash >= 600){ cash -= 600; happiness = Math.min(100, happiness + 8); happinessSamples.push(happiness); updateStats(); } });
    playAgainBtn.addEventListener('click', function(){ resetGame(); });

    document.querySelectorAll('.stall').forEach(el => {
      el.querySelector('.allocate').addEventListener('click', () => {
        const key = el.getAttribute('data-key');
        stalls[key].stock += 10;
        updateStats();
      });
      el.querySelector('.restock').addEventListener('click', () => {
        const key = el.getAttribute('data-key');
        if(cash >= 500){ cash -= 500; stalls[key].stock += 40; updateStats(); }
      });
    });
  }

  function updatePriceLabel(){ priceLabel.innerText = '₹' + ticketPrice; }

  // start
  init();

  // expose for debug
  window._game = {
    getState: ()=>({over,ball,cash,staff,happiness,filled,stalls,soldTotal})
  };

})();
