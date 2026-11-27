/* Town-owned arts records. All money moves between existing town/citizen accounts
   and business balances. Rendering and movement are supplied by the city. */
(function (root) {
  'use strict';
  const studio = 'artstudio', gallery = 'artgallery';
  const types = [studio, gallery];
  const names = { [studio]: "Emma's Creative Studio", [gallery]: 'The Emma Gallery' };
  const roles = {
    [studio]: ['Owner & art instructor', 'Art instructor', 'Studio assistant', 'Professional painter', 'Pottery instructor', 'Art supply manager', 'Receptionist', 'Studio cleaner'],
    [gallery]: ['Gallery curator', 'Art sales associate', 'Gallery assistant', 'Exhibition designer', 'Art restoration specialist', 'Security guard', 'Gallery manager']
  };
  const categories = ['Landscape', 'Abstract', 'Guinea pig portrait', 'Floral', 'Still life', 'Cityscape', 'Sculpture', 'Pottery', 'Seasonal'];
  const titles = ['Sunset Over Pig City', 'The Wheeking Renaissance', 'Toki in the Tulips', "Mochi's Garden", 'A Study in Strawberries', 'Miso’s Midnight Adventure', 'The Girl with the Golden Carrot', 'The Great Romaine', 'First Frost'];
  const lessons = [
    ['Beginner Painting', 9, 8, 1, 4, 0], ['Watercolor Painting', 11.75, 11, 2, 5, 3],
    ['Landscape Painting', 14.5, 13, 2, 6, 0], ['Guinea Pig Portraiture', 9, 14, 2, 6, 2],
    ['Pottery and Sculpture', 11.75, 15, 3, 6, 7], ['Abstract Art', 14.5, 10, 1, 5, 1],
    ['Advanced Oil Painting', 9, 18, 3, 8, 4], ['Paint and Sip (fruit juice)', 14.5, 12, 1, 4, 5],
    ["Children's Art Class", 11.75, 6, 1, 4, 8]
  ].map(([name, hour, price, supplies, xp, category], id) => ({
    id, name, hour, price, supplies, xp, category, capacity: 4, duration: 1.5, difficulty: ['Beginner', 'Intermediate', 'Advanced'][supplies - 1]
  }));
  const commissions = [
    ['Guinea pig portrait', 2], ['Family portrait', 2], ['Building painting', 5], ['Park painting', 0],
    ['Custom abstract', 1], ['Business logo', 1], ['Custom sculpture', 6]
  ];
  const events = [
    ['Pig City Art Walk', 2], ['Friday Gallery Opening', 7, 5], ['Seasonal Art Exhibition', 3],
    ['Guinea Pig Portrait Day', 5], ['Painting Competition', 6], ['Outdoor Painting in the Park', 4],
    ['Charity Art Auction', 8], ['Student Art Showcase', 9], ['Pig City Arts Festival', 12]
  ];
  const dialogue = ['Every pig has a little artist inside them!', 'A little more pink never hurt anyone.', 'Toki, darling, you would make a fabulous portrait subject.', 'Welcome to my gallery! Please admire the paintings, not eat them.', 'Creativity is like hay. You can never have too much.'];
  const ranks = ['Hobby Artist', 'Art Student', 'Emerging Artist', 'Professional Artist', 'Established Artist', 'Master Artist', 'Renowned Pig City Artist'];
  const level = p => Math.min(6, Math.floor((p.artXP || 0) / 12));
  const interest = p => p.emma || p.trait === 'fancy' ? 1 : (p.id * 17 % 11) / 11;
  const sessions = day => [lessons[(day - 1) % 3 * 3], lessons[day % 3 * 3 + 1], lessons[(day + 1) % 3 * 3 + 2]]
    .map((lesson, i) => ({ ...lesson, hour: [9, 11.75, 14.5][i] }));
  const nextEvents = day => events.flatMap(([name, every, offset = 1], id) => {
    const next = day + ((offset - day) % every + every) % every;
    return [{ id, name, day: next }];
  }).sort((a, b) => a.day - b.day || a.id - b.id);
  const account = balance => ({ balance });
  const round = n => Math.round(n * 100) / 100;
  function transfer(from, to, amount) {
    if (!from || !to || !Number.isFinite(amount) || amount <= 0 || from.balance < amount) return false;
    from.balance = round(from.balance - amount);
    to.balance = round(to.balance + amount);
    return true;
  }
  const stats = () => ({ visitors: 0, bookings: 0, sales: 0, wages: 0, supplies: 0, expenses: 0, commission: 0, revenue: 0, satisfaction: 0, reviews: 0 });
  function init(g) {
    return g.arts ||= { nextId: 1, artwork: {}, businesses: {}, bookings: {}, commissions: {}, exhibitions: {}, stock: 0, suppliers: account(0), charity: account(0) };
  }
  function property(s, b) { return b.artProperty ||= 'property-' + s.nextId++; }
  function business(s, b, day, capital = 0) {
    const id = property(s, b);
    return s.businesses[id] ||= { id, type: b.type, balance: capital, day, today: stats(), totals: stats(), prices: {}, reputation: 0 };
  }
  function record(b, key, amount = 1) {
    b.today[key] = round(b.today[key] + amount);
    b.totals[key] = round(b.totals[key] + amount);
  }
  function rollDay(s, b, day) {
    if (b.day === day) return;
    b.day = day;
    b.today = stats();
    if (transfer(b, s.suppliers, 2)) record(b, 'expenses', 2);
  }
  function supplies(s, b, quantity) {
    if (s.stock < quantity) {
      const batch = Math.max(quantity - s.stock, Math.min(8, Math.floor(b.balance / 2)));
      if (!transfer(b, s.suppliers, batch * 2)) return false;
      s.stock += batch;
      record(b, 'supplies', batch * 2);
    }
    s.stock -= quantity;
    return true;
  }
  function wage(b, wallet, amount) {
    if (!transfer(b, wallet, amount)) return false;
    record(b, 'wages', amount);
    return true;
  }
  function create(s, pig, category, day, owner, subject = '') {
    const id = s.nextId++, seed = (Math.imul(id, 2654435761) ^ Math.imul(pig.id, 220613)) >>> 0;
    const quality = Math.min(100, 22 + level(pig) * 10 + seed % 24);
    const rarity = quality >= 84 ? 'Rare' : quality >= 60 ? 'Uncommon' : 'Common';
    const price = Math.round(8 + quality * .42 + level(pig) * 3 + (pig.artReputation || 0) * .4);
    const art = { id, seed, title: subject || (category === 2 && id % 2 ? 'A Portrait of Poke' : titles[category]), artist: pig.id, artistName: pig.name,
      category, day, quality, rarity, originalPrice: price, value: price, owner, display: null,
      status: 'owned', history: [{ owner, day, price: 0 }] };
    s.artwork[id] = art;
    pig.artXP = (pig.artXP || 0) + 2;
    return art;
  }
  function list(art, owner, b, price = art.value) {
    if (art.owner !== owner || !Number.isInteger(price) || price < 1 || price > 100000) return false;
    art.status = 'available';
    art.ask = price;
    art.display = b.id;
    return true;
  }
  function unlist(art, owner) {
    if (art.owner !== owner || art.status !== 'available') return false;
    art.status = 'owned';
    art.display = null;
    return true;
  }
  function buy(art, buyer, wallet, seller, b, day, charity, price = art.ask) {
    if (art.status !== 'available' || art.display !== b.id || art.owner === buyer || !seller || !wallet ||
      !Number.isInteger(price) || price < art.ask || wallet.balance < price) return false;
    const fee = seller === b ? price : Math.floor(price * .2);
    const donation = charity ? Math.floor(price * .1) : 0;
    if (fee > donation) transfer(wallet, b, fee - donation);
    if (price > fee) transfer(wallet, seller, price - fee);
    if (donation) transfer(wallet, charity, donation);
    record(b, 'sales');
    record(b, 'revenue', fee - donation);
    if (seller !== b) record(b, 'commission', fee - donation);
    art.owner = buyer;
    art.history.push({ owner: buyer, day, price });
    art.status = 'sold';
    art.display = null;
    art.value = Math.round((art.value + price) / 2);
    b.reputation++;
    return true;
  }
  function book(s, b, lesson, pig, payer, wallet, day) {
    const key = day + ':' + b.id + ':' + lesson.id;
    const existing = s.bookings[key];
    if ((existing && (existing.state !== 'scheduled' || existing.students.length >= lesson.capacity)) ||
      (pig.artBookingDay === day && pig.artBooking !== key && s.bookings[pig.artBooking]?.state !== 'cancelled') ||
      existing?.students.some(student => student.pig === pig.id)) return false;
    const price = b.prices[lesson.id] || lesson.price;
    const booking = existing || { key, business: b.id, day, lesson, students: [], state: 'scheduled', balance: 0 };
    if (!transfer(wallet, booking, price)) return false;
    s.bookings[key] = booking;
    pig.artBooking = key;
    pig.artBookingDay = day;
    booking.students.push({ pig: pig.id, payer, price });
    record(b, 'bookings');
    return true;
  }
  function settle(s, b, booking, people, wallet, teacher) {
    if (booking.state !== 'scheduled') return;
    const present = booking.students.filter(student => people.has(student.pig));
    const fees = present.reduce((sum, student) => sum + student.price, 0);
    // Keep prepaid fees in escrow so payroll cannot spend money owed to no-shows.
    let held = false;
    if (teacher && fees > 0 && transfer(booking, b, fees)) {
      held = supplies(s, b, booking.lesson.supplies * present.length);
      if (!held) transfer(b, booking, fees);
    }
    booking.state = held ? 'completed' : 'cancelled';
    for (const student of booking.students) {
      const p = people.get(student.pig);
      if (!held || !p) {
        transfer(booking, wallet(student.payer), student.price);
        continue;
      }
      p.artXP = (p.artXP || 0) + booking.lesson.xp;
      p.joy = Math.min(100, p.joy + 8);
      const work = create(s, p, booking.lesson.category, booking.day, p.id);
      student.artwork = work.id;
      student.satisfaction = Math.min(100, 65 + work.quality / 3);
      record(b, 'revenue', student.price);
      record(b, 'reviews');
      record(b, 'satisfaction', student.satisfaction);
      b.reputation++;
    }
    if (held) teacher.artXP = (teacher.artXP || 0) + 1;
  }
  function commission(s, b, artist, kind, subject, customer, wallet, clock, reference) {
    if (!commissions[kind] || !artist || level(artist) < 2) return false;
    const price = 32 + level(artist) * 4 + (kind === 6 ? 12 : 0);
    const escrow = account(0);
    if (!transfer(wallet, escrow, price)) return false;
    if (!supplies(s, b, 3)) { transfer(escrow, wallet, price); return false; }
    const id = s.nextId++;
    s.commissions[id] = { id, business: b.id, artist: artist.id, artistName: artist.name, customer, kind, subject, reference, due: clock + 55, price, balance: escrow.balance, state: 'pending' };
    return true;
  }
  function deliver(s, order, artist, wallet, day) {
    if (order.state !== 'pending') return;
    const b = s.businesses[order.business];
    if (!artist) {
      if (!transfer(order, wallet(order.customer), order.balance)) return;
      s.stock += 3;
      order.state = 'cancelled';
      return;
    }
    const fee = artist.emma ? order.balance : Math.floor(order.balance * .25);
    transfer(order, b, fee);
    if (order.balance) transfer(order, wallet(artist.id), order.balance);
    record(b, 'revenue', fee);
    if (!artist.emma) record(b, 'commission', fee);
    const work = create(s, artist, commissions[order.kind][1], day, order.customer, order.subject);
    work.reference = order.reference;
    order.artwork = work.id;
    order.state = 'delivered';
    artist.artReputation = (artist.artReputation || 0) + 1;
  }
  function paint(c, work, x, y, w, h) {
    if (typeof work.playerCanvas === 'string' && /^[0-7]{192}$/.test(work.playerCanvas) && root.PigPlaytime) {
      c.save();
      root.PigPlaytime.paintGrid(c, work.playerCanvas, x, y, w, h);
      c.restore();
      return;
    }
    let seed = work.seed >>> 0;
    for (const character of work.reference?.name || '') seed = Math.imul(seed ^ character.codePointAt(0), 16777619) >>> 0;
    const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const hue = Math.floor(rand() * 360), color = (delta, light) => `hsl(${hue + delta} 49% ${light}%)`;
    const ellipse = (a, b, rx, ry, fill) => { c.fillStyle = fill; c.beginPath(); c.ellipse(a, b, rx, ry, 0, 0, Math.PI * 2); c.fill(); };
    c.save(); c.translate(x, y); c.scale(w / 100, h / 75);
    c.beginPath(); c.rect(0, 0, 100, 75); c.clip();
    c.fillStyle = color(0, 85); c.fillRect(0, 0, 100, 75);
    switch (work.category) {
      case 0: case 8:
        ellipse(22 + rand() * 50, 22, 9, 9, color(50, 94));
        for (let i = 0; i < 4; i++) ellipse(20 + rand() * 70, 67 + i * 8, 55, 32 + rand() * 15, color(95 + i * 15, 72 - i * 10));
        if (work.reference?.type === 'park') {
          for (const tree of [19, 75]) {
            c.fillStyle = color(34, 32); c.fillRect(tree - 2, 40, 4, 26);
            ellipse(tree, 36, 12, 16, color(105, 48));
          }
          c.fillStyle = color(28, 43); c.fillRect(43, 55, 17, 6); c.fillRect(45, 61, 2, 4); c.fillRect(56, 61, 2, 4);
        }
        break;
      case 2: {
        const coats = work.reference?.coats?.length ? work.reference.coats : [{}];
        for (let i = 0; i < coats.length; i++) {
          const coat = coats[i];
          c.save();
          if (coats.length > 1) {
            c.translate(3 + i * 41, 5 + i * 18);
            c.scale(.54, .7);
          }
          ellipse(51, 49, 34, 20, coat.base || '#fff7de');
          ellipse(37, 50, 18, 18, coat.rear || color(32, 52));
          ellipse(68, 45, 12, 12, coat.eyePatch || coat.base || '#fff7de');
          ellipse(61, 35, 8, 6, coat.ear || color(30, 55));
          ellipse(71, 45, 3, 4, '#342431');
          ellipse(85, 54, 3, 2, '#e29299');
          c.restore();
        }
        break;
      }
      case 3: case 4:
        c.fillStyle = color(25, 55); c.fillRect(0, 55, 100, 20);
        for (let i = 0; i < 13; i++) ellipse(18 + rand() * 66, 18 + rand() * (work.category === 3 ? 34 : 43), 5 + rand() * 9, 6, color(i * 25, 62));
        if (work.category === 3) ellipse(50, 58, 14, 15, color(170, 42));
        break;
      case 5:
        for (let i = 0; i < 8; i++) {
          const top = 18 + rand() * 45;
          c.fillStyle = color(i * 20, 42 + i * 4); c.fillRect(i * 13, top, 12, 75 - top);
          c.fillStyle = '#fff5c4'; for (let j = top + 5; j < 72; j += 9) c.fillRect(i * 13 + 4, j, 4, 3);
        }
        if (work.reference?.type) {
          const facade = { artstudio: '#edb8c8', artgallery: '#f5e5cc', hutch: '#ffcda4' }[work.reference.type] || color(40, 78);
          c.fillStyle = facade; c.fillRect(25, 25, 50, 50);
          c.fillStyle = color(55, 36); c.fillRect(24, 23, 52, 5); c.fillRect(46, 51, 10, 24);
          c.fillStyle = '#fcf0c1'; c.fillRect(30, 39, 12, 12); c.fillRect(59, 39, 12, 12);
        }
        break;
      case 6: case 7:
        ellipse(50, 63, 35, 8, color(0, 66));
        ellipse(50, 43, 22, 22, color(40, 48)); ellipse(48, 36, 15, 14, color(52, 68));
        ellipse(49, 22, 15, 5, color(42, 32));
        if (work.category === 6) ellipse(59, 15, 10, 12, color(40, 61));
        break;
      default:
        for (let i = 0; i < 12; i++) ellipse(rand() * 100, rand() * 75, 5 + rand() * 22, 5 + rand() * 17, color(i * 31, 42 + rand() * 37));
    }
    c.restore();
  }
  const api = { studio, gallery, types, names, roles, categories, lessons, sessions, commissions, nextEvents, dialogue, ranks, level, interest,
    init, property, business, rollDay, record, transfer, wage, supplies, create, list, unlist, buy, book, settle, commission, deliver, paint };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PigArts = api;
})(globalThis);
