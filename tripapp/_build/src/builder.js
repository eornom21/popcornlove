/* ====================================================================
   The first-draft builder. Takes a trip leader's answers (start page) and
   makes a whole trip file from them, on the phone, with no service and no
   guessing about real places: where the leader has not named a place the
   stop is an "idea" with a map search, for the leader (or the planner in
   the live service) to fill in.

   buildTrip(answers) -> trip     answers:
     dest, town, start, end (yyyy-mm-dd), theme (themes.js key),
     kind: 'house' | 'hotel' | 'move',  travel: 'drive' | 'fly' | 'ship',
     people: [{n, r: 'lead'|'crew'|'kid', lvl: 'early'|'big', about}],  home: [{n}],
     likes: [keys of IDEAS], pace: 'packed' | 'balanced' | 'slow',
     foods: [keys of FOODS], eats: "one restaurant a line", musts: "one must-do a line",
     stay: {n, in, out}, name, tagline, music (a key of MUSIC_APPS, or '')
   Also runs under Node (tests): module.exports at the end.
   ==================================================================== */
var IDEAS = {
  beach:    { lbl: 'Beach days', day: 'Beach Day', art: 'pail', ic: '🏖️', tt: 'Beach time', sb: 'Umbrellas, snacks and nowhere to be.', e: 'Beach day! Dig, splash and build.', b: 'Beach day. Bring the sand toys.' },
  hike:     { lbl: 'Real hikes', day: 'Trail Day', art: 'compass', ic: '🥾', tt: 'The big hike', sb: 'The strenuous one. Start early, carry water, and turn around when the slowest hiker says so.', q: 'best hiking trails near', e: 'A big walk in the wild! Look for animals.', b: 'The big hike. Fill your water bottle.' },
  walks:    { lbl: 'Easy walks', day: 'Wander Day', art: 'map', ic: '🚶', tt: 'An easy walk', sb: 'Flat, pretty and short enough for everyone.', q: 'easy scenic walks near', e: 'A nice walk. What can you spot?', b: 'An easy walk. Good for the photo hunt.' },
  museums:  { lbl: 'Museums', day: 'Museum Day', art: 'tickets', ic: '🏛️', tt: 'A museum morning', sb: 'Pick one and take your time. The gift shop counts.', q: 'museums near', e: 'A museum! Find the coolest thing.', b: 'Museum time. Find one thing you did not know.' },
  history:  { lbl: 'History', day: 'History Day', art: 'castle', ic: '🏰', tt: 'A history stop', sb: 'Somewhere with a story. Read the signs out loud in a dramatic voice.', q: 'historic sites near', e: 'A very old place with a story.', b: 'A history stop. Who can find the oldest date?' },
  food:     { lbl: 'Great food', day: 'Food Day', art: 'picnic', ic: '🍽️', tt: 'Eat like a local', sb: 'A market, a bakery, the place everyone talks about.', q: 'best local food in', e: 'Yummy food day! Try one new thing.', b: 'Food day. Try one thing you have never had.' },
  shop:     { lbl: 'Shopping', day: 'Wander and Shop', art: 'gift', ic: '🛍️', tt: 'Shops and a wander', sb: 'No list. See what turns up.', q: 'best shops in', e: 'We look in the shops. Pick one small thing.', b: 'Shops. Find the best souvenir under five dollars.' },
  parks:    { lbl: 'Rides and parks', day: 'Ride Day', art: 'tickets', ic: '🎢', tt: 'Rides and games', sb: 'Go early, eat the treat, stay for the lights.', q: 'amusement parks near', e: 'Rides! Which one is your favorite?', b: 'Ride day. Pick the first ride before we get there.' },
  water:    { lbl: 'Boats and water', day: 'On the Water', art: 'pelican', ic: '⛵', tt: 'Out on the water', sb: 'A boat, a paddle or a ferry. Life jackets on.', q: 'boat tours and rentals near', e: 'A boat ride! Wave at the water.', b: 'Out on the water. Life jacket on.' },
  wildlife: { lbl: 'Animals', day: 'Animal Day', art: 'pelican', ic: '🐬', tt: 'Go see some animals', sb: 'A zoo, an aquarium or the real thing in the wild.', q: 'zoo aquarium wildlife near', e: 'Animals! Which one is the biggest?', b: 'Animal day. Find your favorite for the photo hunt.' },
  sports:   { lbl: 'Games and sports', day: 'Game Day', art: 'medal', ic: '⛳', tt: 'Play something', sb: 'Mini golf, bowling or a ball game. Loser buys the ice cream.', q: 'mini golf and bowling near', e: 'Game time! Try your best.', b: 'Game day. Loser buys the ice cream.' },
  drives:   { lbl: 'Scenic drives', day: 'Scenic Day', art: 'map', ic: '🚗', tt: 'A scenic drive', sb: 'Windows down. Stop at every overlook.', q: 'scenic drives near', e: 'A drive with pretty views. Look out the window!', b: 'Scenic drive. You pick the first three songs.' },
  relax:    { lbl: 'Doing nothing', day: 'Slow Day', art: 'sun', ic: '😌', tt: 'Nothing on the clock', sb: 'Sleep in. Read. Nap twice.', e: 'A slow day. Play what you want.', b: 'Nothing planned. Your call.' },
  shows:    { lbl: 'Shows and music', eve: 1, art: 'tickets', ic: '🎭', tt: 'A show or live music', sb: 'Something with a stage.', q: 'live shows and music in', e: 'A show! Clap at the end.', b: 'Show night.' },
  games:    { lbl: 'Game nights', eve: 1, art: 'bingo', ic: '🎲', tt: 'Game night', sb: 'Cards, a puzzle, or the loudest board game we own.', e: 'Game night! You pick the first game.', b: 'Game night. Bring your A game.' },
  night:    { lbl: 'Grown-up nights out', eve: 1, adults: 1, art: 'gift', ic: '🥂', tt: 'Grown-ups night out', sb: 'Somebody stays with the kids. Everybody else dresses up a little.', q: 'best bars and lounges in' }
};
var FOODS = {
  seafood: ['Seafood', 'seafood restaurants'], pizza: ['Pizza', 'pizza'], bbq: ['Barbecue', 'barbecue'], mexican: ['Mexican', 'Mexican restaurants'],
  italian: ['Italian', 'Italian restaurants'], burgers: ['Burgers', 'burgers'], asian: ['Asian', 'Asian restaurants'], breakfast: ['Big breakfasts', 'breakfast and brunch'],
  icecream: ['Ice cream', 'ice cream'], coffee: ['Coffee and bakeries', 'coffee and bakeries'], veg: ['Vegetarian-friendly', 'vegetarian friendly restaurants'], fancy: ['One fancy night', 'fine dining']
};
var MUSIC_APPS = { spotify: 'Spotify', apple: 'Apple Music', pandora: 'Pandora', amazon: 'Amazon Music', youtube: 'YouTube Music' };
var KINDS = { house: 'One home base: a house or cabin, and we cook a lot', hotel: 'A hotel, and we mostly eat out', move: 'On the move: a new place most nights' };
var TRAVEL = { drive: 'Driving', fly: 'Flying', ship: 'By ship' };
var PACK_BASE = ['Phone charger', 'Sunscreen', 'Refillable water bottle', 'A book', 'Comfortable shoes', 'Any medicine you take', 'Toothbrush', 'Pajamas', 'A light jacket'];
var HUNT_BASE = [['{adult} asleep somewhere that is not a bed', 2], ['Everyone in one photo, all smiling', 3], ['A sign with one of our names on it', 2], ['{lead} looking at this app', 1]];
var BINGO_BASE = ['Someone forgets a charger', 'A hat blows away', 'Second dessert', '{adult} says “back in my day”', 'Someone says “five more minutes”', 'We get a little lost', 'A nap in public', 'Card game gets loud', 'Someone loses their sunglasses', 'Group photo attempt number five', 'A stranger takes our picture', '{kid} asks “are we there yet?”', 'Rain for ten minutes', 'Somebody buys a souvenir', 'We run into someone we know', 'Snack emergency', '{lead} checks the app again', 'Everyone agrees on dinner', 'Someone sings out loud', 'A phone battery dies'];
var JOKES_BASE = [['What travels around the world but stays in one corner?', 'A stamp.'], ['What has cities but no houses, and water but no fish?', 'A map.'], ['Where do sheep go on vacation?', 'The Baa-hamas.'], ['Where do cows go on vacation?', 'Moo York.'], ['Why can’t your nose be twelve inches long?', 'Then it would be a foot.'], ['What do you call a bear with no teeth?', 'A gummy bear.'], ['Why did the picture go to jail?', 'It was framed.'], ['How do you make a tissue dance?', 'Put a little boogie in it.']];
var RULES_BASE = ['Kids stay where a grown-up can see them.', 'Pick a meeting spot at every stop, first thing.', 'Phones charged and on before we split up.', 'Wandering off? Share your spot on the Today tab.'];
var DINNERS_IN = ['Taco night', 'Burgers on the grill', 'Pasta night', 'Breakfast for dinner', 'Build-your-own pizzas', 'Chili and cornbread', 'Stir-fry night'];
var PACKS = {
  beach:  { pack: ['Swimsuits (two, so one is always dry)', 'Beach towel', 'Hat and sunglasses', 'Flip-flops', 'Sand toys'], hunt: ['A whole seashell, not a chip', 'A bird stealing a snack', 'A sandcastle taller than {kid}', 'Sunrise over the water. Someone has to get up', 'A kite in the sky', 'Footprints leading into the waves', 'The reddest sunset', 'A crab'], treats: ['Ice cream', 'Shaved ice', 'Saltwater taffy', 'Donuts', 'Fudge', 'Lemonade'], bingo: ['A seagull steals a snack', 'Sand in the bed', 'Sunburned nose', 'A flip-flop goes missing', 'Dolphin sighting', 'Kite stuck in something', 'A jellyfish scare', 'Sandy sandwich', 'Wet towel on the couch', 'First one in the ocean', 'The cooler runs out of ice', 'Ice cream before noon'], jokes: [['What does the ocean say to the beach?', 'Nothing. It just waves.'], ['Why don’t oysters share?', 'Because they’re shellfish.'], ['What kind of tree fits in your hand?', 'A palm tree.']], rules: ['Kids swim only with a grown-up in the water with them.', 'Check the flags at the lifeguard stand before anyone swims.'], spots: ['On the beach', 'At the pool'], pk: ['crab', 'gull', 'case'] },
  snow:   { pack: ['Warm coat', 'Snow pants', 'Gloves and a hat', 'Wool socks, extra pairs', 'Goggles', 'Lip balm', 'Swimsuit for the hot tub'], hunt: ['A snowman with a face', 'Somebody mid-snowball', 'An icicle longer than your arm', 'A chairlift selfie', 'Hot chocolate with too many marshmallows', 'Animal tracks in the snow', 'The whole group in goggles', 'A snow angel'], treats: ['Hot chocolate', 'Fondue', 'Waffles', 'Cinnamon rolls', 'Apple cider'], bingo: ['Someone falls getting off the lift', 'A lost glove', 'Hot chocolate spill', 'Snowball ambush', 'Goggle tan', 'Frozen eyelashes', 'First chair of the day', 'A yard-sale wipeout', 'Boots on the wrong feet', 'Fireplace nap', 'It starts snowing', 'Someone says “one more run”'], jokes: [['What do snowmen eat for breakfast?', 'Frosted flakes.'], ['Why don’t mountains get cold?', 'They wear snow caps.'], ['What do you call a snowman at the beach?', 'A puddle.']], rules: ['Helmets on. Every run.', 'Ski with a buddy, and pick a lift to meet at.'], spots: ['On the mountain', 'In the lodge'] },
  lake:   { pack: ['Swimsuit', 'Water shoes', 'Bug spray', 'Towel for the dock', 'Flashlight', 'Sweatshirt for the campfire'], hunt: ['A fish, caught or just spotted', 'A canoe or kayak', 'Somebody mid-jump off the dock', 'A perfect skipping stone', 'A campfire', 'A duck, a loon or a heron', 'The stillest water of the trip', 'Stars over the lake'], treats: ['S’mores', 'Ice cream from the stand', 'Pie', 'Popsicles on the dock', 'Pancakes'], bingo: ['Someone falls in', 'A fish gets away', 'Bug bite number ten', 'Cannonball contest', 'Burnt marshmallow', 'A loon calls', 'A canoe goes in circles', 'Wet dog shake', 'Sunset on the dock', 'A flip-flop is lost to the lake', 'Thunder in the distance', 'Pancakes for dinner'], jokes: [['Why are fish so smart?', 'They live in schools.'], ['What did the lake say to the boat?', 'Nothing. It just waved.'], ['What do you call a fish with no eyes?', 'A fsh.']], rules: ['Life jackets on in every boat.', 'Nobody swims alone.'], spots: ['On the dock', 'Out on the water'] },
  city:   { pack: ['Walking shoes you already love', 'A small day bag', 'Portable phone battery', 'One nice outfit', 'Umbrella'], hunt: ['The tallest building you can find', 'A street performer', 'A dog in a sweater', 'The best slice of pizza', 'A yellow taxi', 'A mural', 'A statue, with one of us copying its pose', 'The city lights at night'], treats: ['A pizza slice', 'Bagels', 'Cupcakes', 'A street cart pretzel', 'Fancy hot chocolate', 'Ice cream'], bingo: ['Wrong subway or bus', 'A pigeon gets too close', 'A crowd around a street performer', 'Someone says “my feet hurt”', 'A chorus of car horns', 'A great view from up high', 'A line out the door', 'We walk past a film shoot', 'A museum gift shop gets us', 'Rain, and no umbrella', 'Late-night pizza', 'A celebrity look-alike'], jokes: [['What is the tallest building in any city?', 'The library. It has the most stories.'], ['Why did the traffic light turn red?', 'You would too if you had to change in the middle of the street.'], ['What has four wheels and flies?', 'A garbage truck.']], rules: ['If we get separated, stay put and call.', 'In a crowd, bags stay zipped and in front.'], spots: ['Out exploring', 'In a museum'] },
  desert: { pack: ['Wide hat', 'Hiking shoes', 'Extra water bottles', 'Layers for cold nights', 'Lip balm', 'Sunglasses'], hunt: ['A cactus taller than {adult}', 'A lizard', 'A rock that looks like an animal', 'The longest shadow', 'A sunset on red rock', 'A hawk in the sky', 'Everyone in hats', 'More stars than you have ever seen'], treats: ['Milkshakes', 'Date shakes', 'Diner pie', 'Prickly pear lemonade', 'Ice cream'], bingo: ['Someone says “but it’s a dry heat”', 'Lizard sighting', 'Hat hair', 'Boots full of sand', 'A cactus gets someone', 'Shooting star', 'A water bottle runs empty', 'Tumbleweed', 'The car says 100 degrees', 'A sunset stops everyone', 'A coyote howls', 'Red dust on everything'], jokes: [['Why did the cactus cross the road?', 'It was stuck to the chicken.'], ['What do you call a lizard that sings?', 'A rap-tile.'], ['Why is the desert a bad place to hide?', 'There is sand which is there.']], rules: ['Carry more water than you think you need.', 'Hike early. Rest in the middle of the day.'], spots: ['On a trail', 'At the pool'] },
  tropic: { pack: ['Swimsuits', 'Reef-safe sunscreen', 'Sandals', 'Snorkel mask', 'A light cover-up', 'Bug spray'], hunt: ['A coconut', 'A fish, seen through a snorkel mask', 'A flower bigger than your hand', 'A gecko', 'A drink with a tiny umbrella', 'Footprints on an empty beach', 'A rainbow', 'A palm tree at sunset'], treats: ['Shave ice', 'Fresh pineapple', 'Coconut anything', 'Smoothies', 'Ice cream'], bingo: ['A gecko on the wall', 'Afternoon rain shower', 'Sunscreen in someone’s eye', 'A coconut falls', 'A snorkel mask fogs up', 'A rooster wakes us up', 'Hammock nap', 'Sand in the rental car', 'A rainbow', 'A fish nibbles someone', 'A flower behind an ear', 'Fresh fruit for breakfast'], jokes: [['What kind of tree fits in your hand?', 'A palm tree.'], ['Why did the banana go to the doctor?', 'It wasn’t peeling well.'], ['What do you call a fish wearing a bow tie?', 'Sofishticated.']], rules: ['Sunscreen again after every swim.', 'Nobody swims alone.'], spots: ['On the beach', 'In the water'] },
  europe: { pack: ['Passport', 'Plug adapter', 'Walking shoes', 'A scarf or a light layer', 'A small day bag', 'A pen for forms'], hunt: ['A door older than your country', 'A cat in a window', 'Gelato or a pastry, mid-bite', 'A fountain', 'A bicycle with a basket', 'A sign none of us can read', 'A street musician', 'The view from the highest point'], treats: ['Gelato', 'Pastries', 'Crêpes', 'Hot chocolate', 'Local chocolate'], bingo: ['Church bells', 'We order by pointing', 'A cobblestone stumble', 'A cat adopts us', 'Wrong train platform', 'Second gelato of the day', 'Someone tries the language', 'A very small elevator', 'Dinner after 9 PM', 'Stairs. So many stairs', 'A scooter zips past', 'Coins in a fountain'], jokes: [['Why did the croissant go to the doctor?', 'It felt crumby.'], ['What is in the middle of Paris?', 'The letter R.'], ['What do you call cheese that isn’t yours?', 'Nacho cheese.']], rules: ['Passports stay locked up. Carry a copy.', 'If we get separated, go back to the last place we were all together.'], spots: ['Out exploring', 'At a café'] },
  park:   { pack: ['The comfiest shoes you own', 'Portable phone battery', 'Poncho', 'A small backpack', 'Autograph book'], hunt: ['A ride photo with a funny face', 'The longest line we waited in', 'A treat bigger than your head', 'Fireworks', 'A wave from someone in costume', 'Matching shirts, ours or someone else’s', 'The carousel', 'Someone asleep by 3 PM'], treats: ['Churros', 'Popcorn', 'Ice cream bars', 'Funnel cake', 'Giant pretzels', 'Cotton candy'], bingo: ['Poncho o’clock', 'A ride breaks down', 'Someone is too short for a ride', 'Matching family shirts spotted', 'Stroller traffic jam', 'Fireworks', 'A meltdown, any age', 'Lost in the gift shop', 'Ride photo, eyes closed', 'There when the gates open', 'A snack bigger than a head', 'Asleep on the way out'], jokes: [['Why did the roller coaster go to school?', 'To learn its ups and downs.'], ['What kind of ride do ghosts like best?', 'The roller ghoster.'], ['Why was the carousel tired?', 'It had been going around all day.']], rules: ['Take a photo of the kids each morning, so we know what they are wearing.', 'Lost? Find a worker with a name tag.'], spots: ['In a line', 'On a ride'] },
  wine:   { pack: ['One nice outfit', 'Comfortable flats', 'Sunglasses', 'A light sweater for the evening', 'A tote for what you bring home'], hunt: ['A vineyard row at golden hour', 'The longest table', 'A pile of corks', 'A dog at a tasting room', 'A barrel bigger than {adult}', 'A cheese board before anyone touches it', 'A toast, mid-clink', 'The best view of the valley'], treats: ['Cheese boards', 'Chocolate', 'Olive oil and bread', 'Gelato', 'Pastries'], bingo: ['Someone says “notes of…”', 'A winery dog', 'We buy a bottle', 'The cheese runs out first', 'A toast', 'A picnic blanket', 'Someone joins a wine club', 'Golden hour photo', 'A wrong turn down a vineyard road', 'The driver gets a round of applause', 'A long lunch runs longer', 'Barrel room selfie'], jokes: [['What did the grape say when it got stepped on?', 'Nothing. It just let out a little wine.'], ['Why did the cheese stay home?', 'It was feeling a little blue.'], ['What do you call a grape that tells jokes?', 'A pun-ch line.']], rules: ['Pick the driver before the first stop.', 'Water between tastings.'], spots: ['At a tasting', 'By the pool'] },
  road:   { pack: ['Car snacks', 'Car phone charger', 'A playlist', 'A pillow', 'Sunglasses', 'A paper map, just in case'], hunt: ['A license plate from far away', 'The weirdest roadside attraction', 'A state line or county line sign', 'A slice of diner pie', 'Cows', 'A sunset through the windshield', 'The whole car singing', 'A gas station snack haul'], treats: ['Diner pie', 'Gas station candy', 'Milkshakes', 'Donuts', 'A roadside fruit stand'], bingo: ['Wrong exit', 'Car sing-along', 'Bathroom emergency', 'The world’s largest something', 'A license plate from far away', 'Someone asleep, mouth open', 'Gas station feast', 'Bugs on the windshield', 'Construction delay', 'Cows!', 'An argument over the music', 'A scenic overlook stop'], jokes: [['What has four wheels and flies?', 'A garbage truck.'], ['Why did the bicycle fall over?', 'It was two tired.'], ['What kind of car does a sheep drive?', 'A Lamb-orghini.']], rules: ['Seat belts before the car moves.', 'The driver picks the music. The front seat runs the map.'], spots: ['In the car', 'At a rest stop'] },
  camp:   { pack: ['Sleeping bag', 'Flashlight or headlamp', 'Bug spray', 'Warm layers', 'Camp shoes', 'Marshmallow sticks', 'Rain jacket'], hunt: ['A perfect golden marshmallow', 'A burnt one', 'An animal track', 'The tent, fully up', 'A bird you can name', 'Stars', 'A walking stick', 'Somebody telling a campfire story'], treats: ['S’mores', 'Campfire popcorn', 'Hot chocolate', 'Pancakes', 'Trail mix'], bingo: ['Burnt marshmallow', 'A stuck tent zipper', 'Something rustles in the night', 'Smoke follows someone', 'We forgot the can opener', 'Shooting star', 'A ghost story goes too far', 'Wet socks', 'Someone snores', 'A raccoon visits', 'Up with the sun', 'Camp coffee'], jokes: [['Why can’t you run in a campground?', 'You can only ran. It’s past tents.'], ['What did the big marshmallow say to the little one?', 'You’re s’more than enough.'], ['Why did the tent go to bed early?', 'It was two-tired from being pitched.']], rules: ['Food locked up at night.', 'Nobody leaves camp alone after dark.'], spots: ['At camp', 'On a trail'] },
  cruise: { pack: ['Passport or ID', 'Swimsuits', 'One dressy outfit', 'A lanyard for your room card', 'A day bag for port days'], hunt: ['The ship, from the dock', 'A towel animal', 'The view from the top deck', 'A sunset at sea', 'A new port’s welcome sign', 'The dessert buffet', 'Flying fish or dolphins', 'Everyone dressed up'], treats: ['Soft serve', 'The dessert buffet', 'Room service cookies', 'Port-day ice cream', 'Midnight pizza'], bingo: ['A towel animal', 'Someone gets lost on the ship', 'Buffet, third plate', 'Sea legs wobble', 'Deck chair nap', 'Karaoke', 'Dress-up night photo', 'Flying fish', 'Missed the elevator again', 'The safety drill', 'Sunset at sea', 'Last ones back on the ship'], jokes: [['What do sea monsters eat?', 'Fish and ships.'], ['Where do ships go when they are sick?', 'To the dock.'], ['Why is the ocean so friendly?', 'It waves.']], rules: ['Know your cabin number and your deck.', 'Back on the ship an hour before it leaves port.'], spots: ['On deck', 'At the pool', 'In port'] }
};

function buildTrip(a) {
  a = a || {};
  var WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function clean(s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n || 80); }
  function dOf(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function lines(s, n) { return String(s || '').split(/\n|;/).map(function (x) { return clean(x, 90); }).filter(Boolean).slice(0, n || 12); }
  function maps(q) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q); }
  function list(arr) { return arr.length < 2 ? arr.join('') : arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1]; }
  function hm(m) { var h = Math.floor(m / 60), mm = m % 60, ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + ':' + ('0' + mm).slice(-2) + ' ' + ap; }
  function tm(t) {              /* "2pm", "2:30 PM", "14:30", "noon" -> minutes after midnight, or -1. A bare number is not a time. */
    t = String(t || '').toLowerCase(); if (/\bnoon\b/.test(t)) return 720;
    var m = /(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\b/.exec(t) || /(\d{1,2}):(\d{2})()/.exec(t); if (!m) return -1;
    var h = +m[1], mm = +(m[2] || 0); if (m[3] === 'p' && h < 12) h += 12; else if (m[3] === 'a' && h === 12) h = 0; else if (!m[3] && h >= 1 && h <= 6) h += 12;
    return h > 23 || mm > 59 ? -1 : h * 60 + mm;
  }
  function dayHint(m) {         /* "Tue 2pm", "on Friday", "Day 3": which day a must-do line names, and the words to take out */
    var x = /(^|[\s,(])day\s*(\d{1,2})\b/i.exec(m), j, full, ab;
    if (x && days[+x[2] - 1]) return { day: days[+x[2] - 1], cut: x[0] };
    for (j = 0; j < 7; j++) {
      full = WDL[j]; ab = full.slice(0, 3);
      x = new RegExp('(^|[\\s,(])(on\\s+)?' + full + 's?\\b', 'i').exec(m) ||
        new RegExp('(^|[\\s,(])on\\s+' + ab + '[a-z]{0,2}\\b\\.?', 'i').exec(m) ||
        new RegExp('(^|[\\s,(])' + ab + '[a-z]{0,2}\\.?(?=\\s+(?:at\\s+)?\\d{1,2}(?::\\d{2})?\\s*[ap]\\.?m\\b)', 'i').exec(m) ||
        (ab !== 'Sun' ? new RegExp('^' + ab + '[a-z]{0,2}\\.?(?=\\s*[:\\-–])', 'i').exec(m) : null);
      if (x) { var hit = days.filter(function (dd) { return dOf(dd.d).getDay() === j; })[0]; if (hit) return { day: hit, cut: x[0] }; }
    }
    return null;
  }

  /* ---- the basics ---- */
  var dest = clean(a.dest, 60) || 'Our trip', town = clean(a.town, 60) || dest;
  var th = PACKS[a.theme] ? a.theme : 'beach', pack = PACKS[th];
  var kind = KINDS[a.kind] ? a.kind : 'house', travel = TRAVEL[a.travel] ? a.travel : 'drive';
  var today = new Date(); today.setHours(0, 0, 0, 0);
  var s0 = /^\d{4}-\d{2}-\d{2}$/.test(a.start || '') ? a.start : ymd(new Date(today.getTime() + 30 * 86400000));
  var e0 = /^\d{4}-\d{2}-\d{2}$/.test(a.end || '') && a.end >= s0 ? a.end : ymd(new Date(dOf(s0).getTime() + 4 * 86400000 + 43200000));
  var dates = [], d = dOf(s0), guard = 0;
  while (ymd(d) <= e0 && guard++ < 21) { dates.push(ymd(d)); d.setDate(d.getDate() + 1); }
  e0 = dates[dates.length - 1];
  var N = dates.length;

  /* ---- people ---- */
  var seen = {}, people = [];
  (a.people || []).forEach(function (p) {
    var n = clean(p && p.n, 24); if (!n) return;
    var base = n, i = 2; while (seen[n.toLowerCase()]) n = base + ' ' + i++;
    seen[n.toLowerCase()] = 1;
    var r = p.r === 'lead' || p.r === 'kid' ? p.r : 'crew', o = { n: n, r: r };
    if (r === 'kid') o.lvl = p.lvl === 'big' ? 'big' : 'early';
    if (clean(p.about, 200)) o.about = clean(p.about, 200);
    people.push(o);
  });
  if (!people.length) people.push({ n: 'Me', r: 'lead' });
  if (!people.some(function (p) { return p.r === 'lead'; })) { var f = people.filter(function (p) { return p.r !== 'kid'; })[0] || people[0]; f.r = 'lead'; delete f.lvl; }
  (a.home || []).forEach(function (p) { var n = clean(p && p.n, 24); if (!n || seen[n.toLowerCase()]) return; seen[n.toLowerCase()] = 1; people.push({ n: n, r: 'home' }); });
  people = people.slice(0, 40);
  var leadsL = people.filter(function (p) { return p.r === 'lead'; }), lead = leadsL[0];      /* any number of trip leaders; the first one is the person answering */
  var adults = people.filter(function (p) { return p.r === 'lead' || p.r === 'crew'; }), kidsL = people.filter(function (p) { return p.r === 'kid'; }), goers = adults.concat(kidsL);
  var pick = 0;
  function fill(t) {            /* {adult} {kid} {lead} in the fun lists become real names, a different one each time */
    return String(t).replace(/\{adult\}/g, function () { var o = adults.filter(function (p) { return p !== lead; }); o = o.length ? o : adults; return o[pick++ % o.length].n; })
      .replace(/\{kid\}/g, function () { return kidsL.length ? kidsL[pick++ % kidsL.length].n : 'Somebody'; }).replace(/\{lead\}/g, lead.n);
  }

  /* ---- what they like ---- */
  var likes = (a.likes || []).filter(function (k) { return IDEAS[k]; });
  if (!likes.length) likes = th === 'beach' || th === 'tropic' ? ['beach', 'walks', 'food'] : ['walks', 'food', 'relax'];
  var dayLikes = likes.filter(function (k) { return !IDEAS[k].eve; }), eveLikes = likes.filter(function (k) { return IDEAS[k].eve; });
  if (!dayLikes.length) dayLikes = ['walks', 'relax'];
  var pace = a.pace === 'packed' || a.pace === 'slow' ? a.pace : 'balanced';
  var foods = (a.foods || []).filter(function (k) { return FOODS[k]; });
  var eats = lines(a.eats, 10), musts = lines(a.musts, 14);
  var stay = a.stay || {}, homeName = clean(stay.n, 50) || (kind === 'house' ? 'The house' : kind === 'hotel' ? 'The hotel' : 'Tonight’s stop');
  var tin = tm(stay['in']) >= 0 ? hm(tm(stay['in'])) : '4:00 PM', tout = tm(stay.out) >= 0 ? hm(tm(stay.out)) : kind === 'house' ? '10:00 AM' : '11:00 AM';

  /* ---- days ---- */
  var sid = 0;
  function stop(o) { o.id = 's' + (++sid); return o; }
  function idea(k, at) {
    var I = IDEAS[k], o = { at: at, ic: I.ic, tt: I.tt, sb: I.sb };
    if (I.q) { o.idea = 1; o.links = [['Find ideas', maps(I.q + ' ' + town)]]; }
    if (I.e && kidsL.length) o.kid = { e: I.e, b: I.b };
    if (I.adults && kidsL.length) o.who = adults.map(function (p) { return p.n; });
    return stop(o);
  }
  var days = dates.map(function (dt, i) { return { d: dt, t: '', sub: '', art: 'map', items: [] }; });
  var mid = N > 2 ? days.slice(1, -1) : [days[0]];      /* the days with room for doing things */
  var used = {}, mi = 0;
  if (N === 2) used[days[0].d + 'a'] = 1;                /* an overnight: the first morning is the drive */
  /* must-dos first: a day named in the line ("Tue", "Day 3") wins, else they spread out one a day */
  var mustNames = [];
  musts.forEach(function (m) {
    var hint = dayHint(m), target = hint ? hint.day : null, at = tm(m), text = hint ? m.replace(hint.cut, ' ') : m;
    if (at >= 0) text = text.replace(/[,:\-–]?\s*(\bat\s+)?\d{1,2}(:\d{2})?\s*[ap]\.?m\b\.?/i, ' ').replace(/[,:\-–]?\s*(\bat\s+)?\d{1,2}:\d{2}/, ' ').replace(/[,:\-–]?\s*(\bat\s+)?\bnoon\b/i, ' ');
    text = clean(text.replace(/^[\s,:\-–]+|[\s,:\-–(]+$/g, ''), 80) || m;
    text = text.charAt(0).toUpperCase() + text.slice(1);
    if (!target) { target = mid[mi++ % mid.length]; }
    var late = used[target.d + 'x'] || 0, slot = at >= 0 ? at : !used[target.d + 'a'] ? 600 : !used[target.d + 'p'] ? 840 : 960 + 60 * late;
    if (at < 0 && slot >= 960) used[target.d + 'x'] = late + 1;
    used[target.d + (slot < 780 ? 'a' : 'p')] = 1;
    mustNames.push(text);
    var o = { at: hm(slot), ic: '⭐', tt: text, sb: 'On the must-do list.', star: 1 };
    if (kidsL.length) o.kid = { e: 'A big one today: ' + text + '!', b: 'Must-do: ' + text + '.' };
    target.items.push(stop(o));
    if (!target.t) { target.t = text.length > 26 ? '' : text; target.art = 'medal'; target.sub = 'One from the must-do list'; }
  });
  /* then what they like, in turn */
  var li = 0, ei = 0;
  mid.forEach(function (day, i) {
    var am = !used[day.d + 'a'], pm = !used[day.d + 'p'];
    function add(at) {
      var k = dayLikes[li++ % dayLikes.length];
      if (dayLikes.length > 1 && day.items.some(function (x) { return x.tt === IDEAS[k].tt; })) k = dayLikes[li++ % dayLikes.length];
      day.items.push(idea(k, at)); if (!day.t) { day.t = IDEAS[k].day; day.art = IDEAS[k].art; }
    }
    function free() { day.items.push(stop({ at: '2:00 PM', ic: kind === 'house' ? '🏡' : '🌤️', tt: kind === 'house' ? 'Free time at the house' : 'Free afternoon', sb: 'Naps count.' })); }
    if (pace === 'packed') { if (am) add('10:00 AM'); if (pm) add('2:00 PM'); }
    else if (pace === 'balanced') { if (am) add('10:00 AM'); if (pm) free(); }
    else { if (am) day.items.push(stop({ at: '9:30 AM', ic: '☕', tt: 'A slow morning', sb: 'Coffee, pajamas, no alarms.', kid: kidsL.length ? { e: 'A slow morning. Stay in your pajamas!', b: 'Slow morning. Sleep in.' } : undefined })); if (pm) add('2:00 PM'); }
    if (eveLikes.length && (i % 2 === 1 || mid.length < 3)) day.items.push(idea(eveLikes[ei++ % eveLikes.length], '8:00 PM'));
    if (!day.t) day.t = 'Day ' + (days.indexOf(day) + 1);
    if (!day.sub) day.sub = pace === 'packed' ? 'A full one' : pace === 'slow' ? 'Easy does it' : 'One big thing, then free time';
  });
  /* arriving and leaving */
  var first = days[0], last = days[N - 1], TR = { drive: ['🚗', 'Hit the road', 'Snacks up front. Text the group when you are close.', 'We drive there! Bring a toy for the car.', 'Road trip. Download your shows before we go.'], fly: ['✈️', 'Fly in', 'Bags packed the night before. ID in your pocket.', 'We ride on an airplane! Look out the window.', 'Flight day. Charge everything.'], ship: ['🚢', 'All aboard', 'Papers and ID where you can reach them.', 'We get on a giant ship!', 'Boarding day. Find the top deck first.'] }[travel];
  var arr = [stop({ at: hm(Math.max(360, tm(tin) - 240)), ic: TR[0], tt: TR[1], sb: TR[2], kid: kidsL.length ? { e: TR[3], b: TR[4] } : undefined }),
    stop({ at: tin, ic: kind === 'house' ? '🏠' : travel === 'ship' ? '🛳️' : '🏨', tt: 'Check in at ' + homeName, sb: 'Drop the bags and look around. The details are under Info.', home: 1, 'for': (function () { var o = {}; o[lead.n] = 'You have the confirmation. Everyone follows you.'; return o; })(), kid: kidsL.length ? { e: 'We are here! Find your bed.', b: 'We made it. Go claim your bed.' } : undefined })];
  if (N === 1) arr = [stop({ at: '8:30 AM', ic: TR[0], tt: TR[1], sb: TR[2], kid: kidsL.length ? { e: TR[3], b: TR[4] } : undefined })];
  if (kind === 'house' && N > 1) arr.push(stop({ at: hm(Math.min(1200, tm(tin) + 60)), ic: '🛒', tt: 'First grocery run', sb: 'Two people, one list. It is under Info, and anyone can add to it.', who: adults.slice(0, 2).map(function (p) { return p.n; }) }));
  first.items = arr.concat(first.items);
  if (N > 2 || !first.t) { first.t = N === 1 ? 'The Big Day' : 'Arrival Day'; first.sub = 'Hello, ' + (town.split(',')[0] || 'trip'); first.art = N === 1 ? 'sun' : 'home'; }
  if (N > 1) {
    last.items.push(stop({ at: hm(Math.max(360, tm(tout) - 120)), ic: '🧳', tt: 'Pack up', sb: kind === 'house' ? 'The check-out list is under Info. Everyone takes two jobs.' : 'Check the drawers, the shower and under the bed.', kid: kidsL.length ? { e: 'We pack our bags. Find all your shoes!', b: 'Pack your bag and check under the bed.' } : undefined }));
    last.items.push(stop({ at: tout, ic: '🔑', tt: 'Check out', sb: 'One last look around.', home: 1 }));
    last.items.push(stop({ at: hm(tm(tout) + 30), ic: TR[0], tt: 'Head home', sb: 'Same crew, same seats. Start the Trip Wrapped on the way.', kid: kidsL.length ? { e: 'Time to go home. What was your favorite part?', b: 'Heading home. Pick your top three moments.' } : undefined }));
    last.t = 'Going Home'; last.sub = 'Out by ' + tout.replace(':00', ''); last.art = 'pack';
  }

  /* ---- eating ---- */
  var eat = [], nights = N > 1 ? days.slice(0, -1) : days, restI = 0, inI = 0, crewI = 0, foodI = 0;
  var outEvery = kind === 'house' ? Math.max(2, Math.round(nights.length / Math.max(1, eats.length + 1))) : 1;
  function findOpts() {
    var o = [], n = Math.min(3, foods.length), j;
    for (j = 0; j < n; j++) { var F = FOODS[foods[(foodI + j) % foods.length]]; o.push({ n: F[0], why: 'A vote for ' + F[0].toLowerCase() + ' tonight. The map shows what is near.', q: F[1] + ' near ' + town }); }
    foodI += n;
    if (!o.length) o.push({ n: 'Find a place', why: 'The map shows what is near.', q: 'restaurants near ' + town });
    return o;
  }
  nights.forEach(function (day, i) {
    var id = 'e' + (i + 1), isFirst = i === 0, isLastNight = i === nights.length - 1 && nights.length > 2, slot;
    if (kind === 'house') {
      var out = !isFirst && !isLastNight && eats[restI] && (i % outEvery === outEvery - 1 || nights.length - 1 - i <= eats.length - restI);
      var vote = !eats.length && nights.length >= 4 && i === Math.floor(nights.length / 2);
      if (isFirst) slot = { id: id, d: day.d, meal: 'Dinner', at: '6:30 PM', 'in': true, what: 'Easy first-night dinner', note: 'Takeout or frozen pizzas. Nobody cooks on arrival day.' };
      else if (out) { var r = eats[restI++]; slot = { id: id, d: day.d, meal: 'Dinner out', at: '6:30 PM', opts: [{ n: r, why: 'On the must-go list.', q: r + ', ' + town }] }; }
      else if (vote) { slot = { id: id, d: day.d, meal: 'Dinner out', at: '6:30 PM', opts: findOpts(), note: 'The one night nobody cooks. Heart the one you want.' }; if (slot.opts.length > 1) slot.n = Math.min(3, slot.opts.length); }
      else if (isLastNight) slot = { id: id, d: day.d, meal: 'Dinner', at: '6:00 PM', 'in': true, what: 'Eat the fridge', note: 'Leftovers buffet. Nothing comes home.' };
      else { var c = adults.length > 1 ? [adults[crewI % adults.length].n, adults[(crewI + 1) % adults.length].n] : [adults[0].n]; crewI += 2; slot = { id: id, d: day.d, meal: 'Dinner', at: '6:30 PM', 'in': true, what: DINNERS_IN[inI++ % DINNERS_IN.length], crew: c }; }
    } else {
      if (eats[restI] && !isFirst) { var r2 = eats[restI++]; slot = { id: id, d: day.d, meal: 'Dinner out', at: '6:30 PM', opts: [{ n: r2, why: 'On the must-go list.', q: r2 + ', ' + town }].concat(foods.length ? findOpts().slice(0, 1) : []) }; }
      else slot = { id: id, d: day.d, meal: isFirst ? 'First dinner' : 'Dinner out', at: isFirst ? '6:30 PM' : '6:30 PM', opts: findOpts(), note: foods.length > 1 ? 'Heart the one you want. Most hearts wins.' : '' };
      if (slot.opts.length > 1) slot.n = Math.min(3, slot.opts.length);
    }
    if (!slot.note) delete slot.note;
    eat.push(slot);
    var night = day.items.filter(function (x) { return x.at === '8:00 PM'; })[0];
    day.items.push(stop({ at: slot.at, ic: slot['in'] ? '🍽️' : '🍴', tt: slot['in'] ? slot.what : slot.opts.length === 1 ? 'Dinner at ' + slot.opts[0].n : 'Dinner out', sb: slot['in'] ? (slot.crew ? 'Cooking: ' + list(slot.crew) + '. Cooks do not clean.' : slot.note || '') : slot.opts.length === 1 ? 'From the must-go list.' : 'Vote in the Eat tab.', kid: kidsL.length ? { e: 'Dinner time! Wash your hands.', b: slot['in'] ? 'Dinner at home. You set the table.' : 'Dinner out. Vote in the Eat tab.' } : undefined }));
    if (night) { day.items.splice(day.items.indexOf(night), 1); day.items.push(night); }
  });
  /* leftover must-go restaurants become lunches */
  var li2 = 0; while (eats[restI] && mid.length) { var dl = mid[li2++ % mid.length], rr = eats[restI++]; eat.push({ id: 'l' + restI, d: dl.d, meal: 'Lunch', at: '12:30 PM', opts: [{ n: rr, why: 'On the must-go list.', q: rr + ', ' + town }] }); dl.items.push(stop({ at: '12:30 PM', ic: '🥪', tt: 'Lunch at ' + rr, sb: 'From the must-go list.' })); if (li2 > 20) break; }
  days.forEach(function (day) {
    day.items.forEach(function (x) { for (var k in x) if (x[k] === undefined) delete x[k]; });
    day.items.sort(function (p, q) { return tm(p.at) - tm(q.at); });
  });
  eat.sort(function (p, q) { return p.d < q.d ? -1 : p.d > q.d ? 1 : tm(p.at) - tm(q.at); });

  /* ---- lists ---- */
  var packL = PACK_BASE.concat(pack.pack);
  if (travel === 'fly') packL.push('ID or passport', 'Headphones for the plane');
  if (travel === 'drive' && th !== 'road') packL.push('Snacks for the car');
  if (kidsL.length) packL.push('One comfort thing from home');
  var uniq = {}; packL = packL.filter(function (x) { var k = x.toLowerCase().slice(0, 12); if (uniq[k]) return false; uniq[k] = 1; return true; });
  var lists = [{ id: 'pack', t: 'Packing list', art: 'pack', per: true, items: packL }];
  if (kind === 'house') lists.push({ id: 'groc', t: 'First grocery run', art: 'picnic', items: ['Coffee and filters', 'Milk, eggs, butter', 'Bread and sandwich things', 'Fruit and snacks', 'Drinks', 'First two dinners', 'Paper towels and trash bags', 'Ice'] });
  var book = [(kind === 'house' ? 'The house' : kind === 'hotel' ? 'The hotel' : 'Every night’s stay') + ': confirmed'];
  if (travel === 'fly') book.push('Flights and seats', 'A ride from the airport');
  if (travel === 'ship') book.push('Boarding papers', 'Shore trips');
  mustNames.forEach(function (m) { book.push(m); }); eats.forEach(function (r) { book.push('A table at ' + r); });
  /* jobs: a group list a trip leader hands out, one line to a person. It shows on that person's own list, and the leaders see it checked off */
  lists.push({ id: 'jobs', t: 'Who’s doing what', art: 'jobs', note: 'A trip leader can give each one to somebody', items: kind === 'house' ? ['Bring the big cooler', 'Bring chairs for outside', 'Bring games and a deck of cards', 'Bring the speaker', 'Take the trash out on the last morning'] : ['Keep everyone’s tickets and confirmations', 'Bring a power strip for the chargers', 'Pack snacks for the travel day', 'Carry the first-aid kit'] });
  lists.push({ id: 'book', t: 'Book ahead', art: 'tickets', note: leadsL.length > 1 ? 'The trip leaders’ list' : lead.n + '’s list', items: book.slice(0, 24) });
  lists.push(kind === 'house' ? { id: 'leave', t: 'Before we leave', art: 'home', items: ['Strip the beds', 'Run the dishwasher', 'Empty the fridge', 'Trash out', 'Check every drawer and under every bed', 'Lock the doors and windows'] }
    : { id: 'leave', t: 'Before we check out', art: 'home', items: ['Check the drawers and the closet', 'Check the shower', 'Check under the beds', 'Chargers out of the walls', 'Room keys back'] });

  /* ---- the fun ---- */
  var hunt = pack.hunt.map(function (t, i) { return { id: 'h' + (i + 1), t: fill(t), p: /sunrise|stars|dolphin|fish|rainbow|shooting/i.test(t) ? 3 : i % 3 === 1 ? 2 : 1 }; });
  HUNT_BASE.forEach(function (h, i) { hunt.push({ id: 'h' + (pack.hunt.length + i + 1), t: fill(h[0]), p: h[1] }); });
  var bingo = pack.bingo.concat(BINGO_BASE.map(fill));
  var jokes = pack.jokes.concat(JOKES_BASE);

  /* ---- info ---- */
  var info = [];
  info.push({ id: 'go', t: 'Getting there', art: 'map', rows: [['How', TRAVEL[travel]], ['Arrive', dates.length ? WDL[dOf(s0).getDay()] + ', check-in at ' + tin : tin], ['Leave', WDL[dOf(e0).getDay()] + ', out by ' + tout]], lines: travel === 'drive' ? ['Share your spot on the Today tab when you are close.'] : travel === 'fly' ? ['Flight numbers and seats go here. Your trip leader adds them.'] : ['Boarding time and terminal go here. Your trip leader adds them.'] });
  if (kind === 'house' && adults.length > 1) info.push({ id: 'crews', t: 'Dinner crews', art: 'picnic', rows: eat.filter(function (s) { return s.meal !== 'Lunch'; }).map(function (s) { return [WDL[dOf(s.d).getDay()], s['in'] ? (s.crew ? list(s.crew) + ': ' + s.what.toLowerCase() : s.what) : 'Out: ' + s.opts[0].n]; }), lines: ['Cooks do not clean. Everyone else does.'] });
  info.push({ id: 'rules', t: 'Ground rules', art: 'compass', lines: pack.rules.concat(kidsL.length ? RULES_BASE : RULES_BASE.slice(1)) });
  info.push({ id: 'help', t: 'If something goes wrong', art: 'light', rows: [['Emergency', 'Call the local emergency number (911 in the US)'], ['Lost', 'Stay put and share your spot from the Today tab'], ['Everything else', 'Ask ' + leadsL.map(function (p) { return p.n; }).join(' or ')]] });

  /* ---- the name ---- */
  var place = town.split(',')[0];
  var name = clean(a.name, 40) || place + ' ' + dOf(s0).getFullYear();
  var words = name.split(' '), tail = words.slice(-2).join(' ');      /* the label under the icon: "Calloway Beach Week" -> "Beach Week" */
  var short = name.length <= 14 ? name : words.length > 2 && tail.length <= 14 ? tail : place.length <= 14 ? place : name.slice(0, 14).trim();
  var trip = {
    v: 1, rev: 1, id: 'draft', name: name, 'short': short, tagline: clean(a.tagline, 70) || THEMES_MOOD(th) , where: dest, town: town,
    dates: [s0, e0], kind: kind, theme: { key: th, pk: pack.pk || ['case'] }, people: people,
    home: { n: homeName, a: town, 'in': WDL[dOf(s0).getDay()] + ', ' + tin, out: WDL[dOf(e0).getDay()] + ', ' + tout, lines: [kind === 'house' ? 'Your trip leader adds the address, door code and wifi. Only people on the trip see them.' : 'Your trip leader adds the address and confirmation. Only people on the trip see them.'] },
    spots: (kind === 'house' ? ['At the house'] : kind === 'hotel' ? ['At the hotel'] : ['With the group']).concat(pack.spots, ['Out for a walk', 'Gone for food', 'Resting']),
    days: days, eat: eat, lists: lists, hunt: hunt, treats: pack.treats.slice(), bingo: bingo, jokes: jokes, info: info,
    music: MUSIC_APPS[a.music] ? { app: a.music } : undefined,
    demo: [['n:welcome', { x: 'Welcome to the ' + name + ' app. Start with your packing list under Info.', b: lead.n }, 3]]
  };
  if (!trip.music) delete trip.music;
  return trip;
  function THEMES_MOOD(k) { try { return THEMES[k].mood; } catch (e) { return ''; } }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { buildTrip: buildTrip, IDEAS: IDEAS, FOODS: FOODS, PACKS: PACKS, KINDS: KINDS, TRAVEL: TRAVEL, MUSIC_APPS: MUSIC_APPS };
