/* Offline support for the Monroe Holidays app. Bump VERSION (and BUILD in _build/src/data.js) when files change.

   Three rules, each learned the hard way (see CLAUDE.md, v20):
   1. A new version does NOT take over by itself. It waits until the page says "go" (main.js, once nothing is
      still loading). On an iPhone a take-over in the first seconds cut off the pictures that were still
      arriving, and the iPhone showed a "?" box for them for as long as the app stayed open.
   2. Nothing is handed to the page, or kept, until the whole file has arrived. A half-arrived picture is
      thrown away and the page asks again.
   3. Everything is fetched fresh from the host (never from the browser's own 10-minute copy).
   4. ASSETS (written by _build/build.py, never by hand) gives each picture and font a short hash of its
      bytes. A file is kept under its name plus that hash, so a new version copies what has not changed
      from the old version's shelf instead of downloading it again, and a picture that was redrawn under
      the same name can never be mistaken for the old one. */
var VERSION = 'mh-v56';
var ASSETS = /*ASSETS*/{"audio/k/e-dave-c.mp3":"6f47b3acfe","audio/k/e-dave-v.mp3":"05efc702a4","audio/k/e-fondue-c.mp3":"70cae1bd40","audio/k/e-fondue-v.mp3":"f7c9de1164","audio/k/e-gifts-c.mp3":"21f4539bd7","audio/k/e-gifts-v.mp3":"ef2b5717be","audio/k/e-lights-c.mp3":"fb3a76d892","audio/k/e-lights-v.mp3":"44fb23ba25","audio/k/e-skate-c.mp3":"0e7f028dad","audio/k/e-skate-v.mp3":"cbc2404b84","audio/k/e-skate13-c.mp3":"b45d492ba8","audio/k/e-skate13-v.mp3":"27c30d0441","audio/k/j0.mp3":"dce44869ba","audio/k/j1.mp3":"9a908abbc5","audio/k/j10.mp3":"a557fa6928","audio/k/j11.mp3":"a9cd51dc45","audio/k/j12.mp3":"1a19db671f","audio/k/j13.mp3":"5a5e919599","audio/k/j14.mp3":"a6a20ad92b","audio/k/j15.mp3":"9687e03cd8","audio/k/j16.mp3":"572eca81be","audio/k/j17.mp3":"b3cb05d544","audio/k/j18.mp3":"a9b0c8e031","audio/k/j19.mp3":"da69656f62","audio/k/j2.mp3":"9c48f2de2d","audio/k/j3.mp3":"18906c783c","audio/k/j4.mp3":"9418985eb9","audio/k/j5.mp3":"2139d73190","audio/k/j6.mp3":"65998835f0","audio/k/j7.mp3":"80781f27a6","audio/k/j8.mp3":"04a3044405","audio/k/j9.mp3":"443cdcd3e1","audio/k/s0.mp3":"469564ec42","audio/k/s1.mp3":"b884f946b1","audio/k/s10.mp3":"71a473e547","audio/k/s11.mp3":"734bc5fd59","audio/k/s12.mp3":"009df2709a","audio/k/s13.mp3":"13c2613ce7","audio/k/s14.mp3":"9111eb818b","audio/k/s15.mp3":"ad10581b4a","audio/k/s16.mp3":"b3a59377ed","audio/k/s17.mp3":"e9e0ab5003","audio/k/s18.mp3":"c54bd339c6","audio/k/s19.mp3":"c44a6198d5","audio/k/s2.mp3":"537765c780","audio/k/s20.mp3":"10d35a81fe","audio/k/s3.mp3":"eccb21d140","audio/k/s4.mp3":"70f58815e2","audio/k/s5.mp3":"252aa685d4","audio/k/s6.mp3":"bec05cb433","audio/k/s7.mp3":"1f7d02df65","audio/k/s8.mp3":"dad9d07c4e","audio/k/s9.mp3":"407c5bb74c","audio/k/tree.mp3":"e970806a7c","events.json":"92db6c04eb","fonts/berkshire-swash-LICENSE.txt":"2ddf998e07","fonts/berkshire.woff2":"8205fa4dfb","fonts/caveat-OFL.txt":"a3431424ab","fonts/caveat.woff2":"94184f016b","fonts/figtree.woff2":"57fd1acf8d","fonts/shrikhand.woff2":"ff902d88f0","icon-180.png":"fba3ad226c","icon-192.png":"424f1ed164","icon-512.png":"a40bdb020e","icon-512m.png":"a92216b1f3","img/deck/bells.webp":"e847f09e21","img/deck/bg-stone.jpg":"976d55a90f","img/deck/bg-white.jpg":"493a4cdfb7","img/deck/birch.webp":"4925bdecc2","img/deck/blanket.webp":"49c486a0a6","img/deck/blankets.webp":"37392b7fcb","img/deck/bow-gold.webp":"1d8e023412","img/deck/bow-red.webp":"89cf63c1a6","img/deck/candlesticks.webp":"dd5cc2dc0a","img/deck/candycanes.webp":"5a41d30cd6","img/deck/cardinal.webp":"f1e388692c","img/deck/chair-cream.webp":"0c087e6024","img/deck/chair-leather.webp":"82e077efe6","img/deck/chair-plaid.webp":"9199c0e33b","img/deck/cocoa.webp":"d7b8e83521","img/deck/cookies.webp":"9828fdd764","img/deck/dogbed.webp":"429120b85f","img/deck/doughbowl.webp":"d61d17082a","img/deck/fire-stone.webp":"f7a24132c1","img/deck/fire-white.webp":"7492241fbb","img/deck/floorlamp.webp":"3a8558efe7","img/deck/garland.webp":"a1bac56d2d","img/deck/gingerbread.webp":"b210e962f5","img/deck/holly.webp":"9ca3b0bc27","img/deck/lantern.webp":"89930e1507","img/deck/lights.webp":"bac69dec73","img/deck/mistletoe.webp":"0165b14dec","img/deck/nutcracker.webp":"484973402f","img/deck/ornaments.webp":"e3c0ef26e7","img/deck/poinsettia.webp":"df592d808d","img/deck/pouf.webp":"2ec19c6553","img/deck/presents.webp":"c6c53cf9d1","img/deck/reindeer.webp":"98daae6716","img/deck/rocker.webp":"1f5b5eb86f","img/deck/santa.webp":"431f72bea3","img/deck/sign-believe.webp":"e2843a2213","img/deck/sign-deck.webp":"0b8bae4928","img/deck/sign-falala.webp":"ebe8aadaf9","img/deck/sign-hoho.webp":"27c2512539","img/deck/sign-jingle.webp":"79b4ab8951","img/deck/sign-joy.webp":"71bfd347ce","img/deck/sign-merry.webp":"9db5b84444","img/deck/sign-santa.webp":"812967781e","img/deck/sign-shalom.webp":"3e34fd1366","img/deck/sign-snow.webp":"cb9861357f","img/deck/sled.webp":"8584e0d075","img/deck/snowglobe.webp":"39f93b3b0c","img/deck/star.webp":"b9d5d0a8e8","img/deck/stocking-green.webp":"0287a20fa8","img/deck/stocking-knit.webp":"f00ab163d0","img/deck/stocking-plaid.webp":"c52aa4793f","img/deck/stocking-red.webp":"52474e4cef","img/deck/swag.webp":"7c4f6e9741","img/deck/t/bells.webp":"e5201cfaec","img/deck/t/birch.webp":"070ac17a98","img/deck/t/blanket.webp":"26b8d3670e","img/deck/t/blankets.webp":"ecb0aa1d08","img/deck/t/bow-gold.webp":"91e0a3e4d0","img/deck/t/bow-red.webp":"35943f28c0","img/deck/t/candlesticks.webp":"dbbfd71a73","img/deck/t/candycanes.webp":"678807ee01","img/deck/t/cardinal.webp":"41bb8648b8","img/deck/t/chair-cream.webp":"6a2592f80c","img/deck/t/chair-leather.webp":"a513ad5893","img/deck/t/chair-plaid.webp":"145938b433","img/deck/t/cocoa.webp":"b991ff9276","img/deck/t/cookies.webp":"ac414396f8","img/deck/t/dogbed.webp":"f8d459837b","img/deck/t/doughbowl.webp":"3c1717f32d","img/deck/t/floorlamp.webp":"c53861bf95","img/deck/t/garland.webp":"859db60d13","img/deck/t/gingerbread.webp":"7390e153bf","img/deck/t/holly.webp":"9046877f6a","img/deck/t/lantern.webp":"758f49aef0","img/deck/t/lights.webp":"1bd2fc18b0","img/deck/t/mistletoe.webp":"be89ed37cd","img/deck/t/nutcracker.webp":"c9401ed066","img/deck/t/ornaments.webp":"5c59d3a80b","img/deck/t/poinsettia.webp":"b7113a865f","img/deck/t/pouf.webp":"1c76b1e73c","img/deck/t/presents.webp":"210015ca09","img/deck/t/reindeer.webp":"5c3a7e60c8","img/deck/t/rocker.webp":"3b1cbc723e","img/deck/t/santa.webp":"a956a6a1bd","img/deck/t/sign-believe.webp":"06fa2b220e","img/deck/t/sign-deck.webp":"7bf7e29a54","img/deck/t/sign-falala.webp":"020f463b0f","img/deck/t/sign-hoho.webp":"c3b14cc764","img/deck/t/sign-jingle.webp":"19fff564d3","img/deck/t/sign-joy.webp":"ce0a6fb4a3","img/deck/t/sign-merry.webp":"8031305d5a","img/deck/t/sign-santa.webp":"d150e2a617","img/deck/t/sign-shalom.webp":"e0c5dc44ff","img/deck/t/sign-snow.webp":"1b6d6acca8","img/deck/t/sled.webp":"a9edaef462","img/deck/t/snowglobe.webp":"4cf9022cdf","img/deck/t/star.webp":"edcd48d467","img/deck/t/stocking-green.webp":"6e353f83ed","img/deck/t/stocking-knit.webp":"24c6cabd21","img/deck/t/stocking-plaid.webp":"e78a9d5e2e","img/deck/t/stocking-red.webp":"d50ec5190b","img/deck/t/swag.webp":"75fd3ed8a3","img/deck/t/table-lamp.webp":"f83dfdfc24","img/deck/t/table-round.webp":"946968d929","img/deck/t/tabletree.webp":"29067e2f7b","img/deck/t/teddy.webp":"e1f06eb405","img/deck/t/tree.webp":"19391a9c72","img/deck/t/village.webp":"ac8df8384f","img/deck/t/wreath.webp":"75644eacf2","img/deck/table-lamp.webp":"6649d7cb26","img/deck/table-round.webp":"21a85e1138","img/deck/tabletree.webp":"23597b452d","img/deck/teddy.webp":"d8d8f336ce","img/deck/tree.webp":"99625016e1","img/deck/village.webp":"98ce21e4e2","img/deck/wreath.webp":"88c2c51d16","img/ff-bells.webp":"5ea9a27d1c","img/ff-fist-up.webp":"d2f14f3236","img/ff-fist-xmas.webp":"581ca1ffe8","img/ff-santa.webp":"797603f3ff","img/fort/bg.jpg":"709da6e746","img/fort/block.webp":"17f9dd14d1","img/fort/face-0.webp":"2396fe03fc","img/fort/face-1.webp":"659b8e79af","img/fort/face-2.webp":"621b246dfd","img/fort/face-3.webp":"c802908114","img/fort/face-4.webp":"83c28ec093","img/fort/face-5.webp":"b4ceeb3b45","img/fort/face-6.webp":"cba42c1a3e","img/fort/face-7.webp":"380348c0db","img/fort/hand-blue.webp":"6bc1051706","img/fort/hand-green.webp":"97483d958c","img/fort/hand-purple.webp":"0f72fe6aca","img/fort/hand-red.webp":"a779e07bf7","img/fort/mitt-blue.webp":"4c23c829d3","img/fort/mitt-green.webp":"cd929cef89","img/fort/mitt-purple.webp":"d8c03dce61","img/fort/mitt-red.webp":"edae01b730","img/fort/splat-glass.webp":"982f1137d4","img/fort/splat.webp":"667af5f3eb","img/fun/ftree-s.webp":"d60e14eca4","img/fun/ftree.webp":"07b9e871b4","img/fun/lit-lamp.webp":"f61be7a699","img/fun/lit-tree.webp":"071d93b50d","img/fun/lit-win.webp":"d374ecb167","img/fun/orns.webp":"bb789794cb","img/fun/pk-deer.webp":"85041f88ac","img/fun/pk-elf.webp":"03adf5e013","img/fun/pk-hat.webp":"966c63d532","img/fun/pk-snowman.webp":"d580feec84","img/fun/room-s.jpg":"b371076654","img/fun/room.jpg":"ccc6103140","img/fun/scanner-s.jpg":"6d0141a119","img/fun/scanner.jpg":"9a29068477","img/fun/sleigh.webp":"8acc2aedab","img/fun/smoke-s.webp":"ec594d9f87","img/fun/smoke.webp":"0020c7903a","img/fun/snowball.webp":"f5537ee843","img/fun/splat.webp":"15f38fcb7a","img/fun/twinkle.webp":"98a94956c0","img/hero-lit.jpg":"548ae52a5a","img/hero-off.jpg":"cf4a7e5cc1","img/jig/1.webp":"1197973f5f","img/jig/10.webp":"5381c26145","img/jig/11.webp":"d95baf2db3","img/jig/12.webp":"df85fabc1f","img/jig/13.webp":"9efba3769a","img/jig/14.webp":"cba759baf0","img/jig/15.webp":"4a505ba825","img/jig/2.webp":"12bf46acd3","img/jig/3.webp":"ca48956186","img/jig/4.webp":"b3dc76643e","img/jig/5.webp":"ea85f34dc6","img/jig/6.webp":"412f58c8fe","img/jig/7.webp":"d06d3ec56e","img/jig/8.webp":"5f5ab1631b","img/jig/9.webp":"75a55e297f","img/notes/cork.jpg":"c64185998a","img/notes/garland.webp":"53d04678c7","img/notes/n-card.webp":"a0cec0c754","img/notes/n-cream.webp":"d517a5ecf5","img/notes/n-kraft.webp":"67595a7e25","img/notes/n-mint.webp":"63532790fe","img/notes/n-pink.webp":"26e2f7b8bb","img/notes/n-yellow.webp":"e0b55db452","img/shelf/a.webp":"d5b93de792","img/shelf/b.webp":"1afae0dc01","img/shelf/c.webp":"c8460a7ca3","img/shelf/d.webp":"b69a35563e","img/shelf/p-lantern.webp":"64b80b70f6","img/shelf/p-nutcracker.webp":"566b4384e7","img/shelf/p-snowglobe.webp":"15adb8df86","img/shelf/p-tabletree.webp":"07ffa6af3d","img/snow/arm-mitten.webp":"c71b1ba81f","img/snow/arm-stick.webp":"6fae1f1d23","img/snow/arm-wave.webp":"65db5a2e57","img/snow/ball-1.webp":"e4097779c1","img/snow/ball-2.webp":"5902a3c67c","img/snow/ball-3.webp":"a37683469a","img/snow/bg-dusk.jpg":"f8677e6189","img/snow/bg-morning.jpg":"7ffbc5c126","img/snow/bowtie.webp":"84f4b39835","img/snow/brows.webp":"fc016e5694","img/snow/buttons-big.webp":"7a5ccc9a5c","img/snow/buttons-coal.webp":"904ebaba2b","img/snow/candycane.webp":"64d5e0e2a1","img/snow/cardinal.webp":"4b49bc6f38","img/snow/cat.webp":"8ce26c1beb","img/snow/cocoa.webp":"3d686832eb","img/snow/dog.webp":"9ee16bca4a","img/snow/eyes-button.webp":"c0426754ca","img/snow/eyes-coal.webp":"858ebe74fe","img/snow/eyes-googly.webp":"d0c8c519ca","img/snow/gifts.webp":"e8e053f680","img/snow/hat-beanie.webp":"51e5aad490","img/snow/hat-bobble.webp":"f5e57e9630","img/snow/hat-bucket.webp":"e6706a5513","img/snow/hat-cap.webp":"dda6ee4367","img/snow/hat-cowboy.webp":"730782d530","img/snow/hat-crown.webp":"75779cec47","img/snow/hat-earmuffs.webp":"0b401fbb57","img/snow/hat-party.webp":"05991b087a","img/snow/hat-santa.webp":"99ef8f8e32","img/snow/hat-trapper.webp":"4d0b959622","img/snow/hearts.webp":"9b0f55c164","img/snow/holly.webp":"168e9bbccd","img/snow/lantern.webp":"16f544dac4","img/snow/lights.webp":"77cbb35f55","img/snow/mouth-berry.webp":"ad45da1c28","img/snow/mouth-coal.webp":"fd8fbaadd3","img/snow/necktie.webp":"984c116996","img/snow/nose-carrot.webp":"234960ffa7","img/snow/nose-stubby.webp":"e76a2e5e4f","img/snow/scarf-blue.webp":"ce7c540e8f","img/snow/scarf-green.webp":"334b93013b","img/snow/scarf-plaid.webp":"2582d7f035","img/snow/scarf-rainbow.webp":"d9cea738a0","img/snow/shades.webp":"12cbc33afa","img/snow/shovel.webp":"9734779ac3","img/snow/skis.webp":"24d87004cb","img/snow/sled.webp":"db67b9dcbb","img/snow/stache.webp":"cbfcbddd8b","img/snow/t/arm-mitten.webp":"0fd49fe87c","img/snow/t/arm-stick.webp":"6b732a0d94","img/snow/t/arm-wave.webp":"81d41fd23a","img/snow/t/ball-1.webp":"78a9f1e798","img/snow/t/ball-2.webp":"8c68a11080","img/snow/t/ball-3.webp":"d90826501d","img/snow/t/bowtie.webp":"fbbec10d65","img/snow/t/brows.webp":"a389394239","img/snow/t/buttons-big.webp":"5950e59641","img/snow/t/buttons-coal.webp":"8b4176e4d8","img/snow/t/candycane.webp":"db63691765","img/snow/t/cardinal.webp":"dec552ece3","img/snow/t/cat.webp":"1b3df03056","img/snow/t/cocoa.webp":"596d3da875","img/snow/t/dog.webp":"c5e7d12d1d","img/snow/t/eyes-button.webp":"b4efe91f19","img/snow/t/eyes-coal.webp":"892ee0e3c2","img/snow/t/eyes-googly.webp":"8c791af863","img/snow/t/gifts.webp":"f3fe62446c","img/snow/t/hat-beanie.webp":"b2e19801f0","img/snow/t/hat-bobble.webp":"7b8c8dacd9","img/snow/t/hat-bucket.webp":"ae32c5e645","img/snow/t/hat-cap.webp":"e8cadbcbc8","img/snow/t/hat-cowboy.webp":"f720b159ef","img/snow/t/hat-crown.webp":"1615fab6ef","img/snow/t/hat-earmuffs.webp":"fb2fbac7f9","img/snow/t/hat-party.webp":"c1363783db","img/snow/t/hat-santa.webp":"c8ce0f8711","img/snow/t/hat-trapper.webp":"86cee4b9c6","img/snow/t/hearts.webp":"0ecc1a6870","img/snow/t/holly.webp":"e2670e7856","img/snow/t/lantern.webp":"5e4073d64a","img/snow/t/lights.webp":"eea9b9564e","img/snow/t/mouth-berry.webp":"fdc4436d20","img/snow/t/mouth-coal.webp":"21e28c4848","img/snow/t/necktie.webp":"e93687f023","img/snow/t/nose-carrot.webp":"d993e7a6cb","img/snow/t/nose-stubby.webp":"fbc421996f","img/snow/t/scarf-blue.webp":"b53df1d2c4","img/snow/t/scarf-green.webp":"bc2da4e9ba","img/snow/t/scarf-plaid.webp":"f9b8193d02","img/snow/t/scarf-rainbow.webp":"ffdecf662d","img/snow/t/shades.webp":"37eca6487e","img/snow/t/shovel.webp":"a6900dc6db","img/snow/t/skis.webp":"47022cf96d","img/snow/t/sled.webp":"47923594c2","img/snow/t/stache.webp":"5d1d436378","img/snow/t/tree.webp":"395eb1fdea","img/snow/tree.webp":"b8a28386dc","img/tiles/bd.webp":"cdb4c7c2f8","img/tiles/char.webp":"c7bfd41419","img/tiles/deck.webp":"e1a520f026","img/tiles/draw.webp":"69031f4afa","img/tiles/emoji.webp":"832ff9c3b7","img/tiles/ff.webp":"787ae73254","img/tiles/fort.webp":"b06bbe893e","img/tiles/jig.webp":"9fe523d862","img/tiles/nn.webp":"e7e775dc42","img/tiles/rank.webp":"1d90fdde00","img/tiles/sb.webp":"6f1f00c3c7","img/tiles/snow.webp":"9d52737efd","img/tiles/tc.webp":"d14b377ab3","img/tiles/triv.webp":"b3f5008d78","img/ttl/games.webp":"cca995d4f8","img/ttl/home.webp":"fb8e2f09c4","img/ttl/lists.webp":"56ba6560a4","img/ttl/notes.webp":"0353ab813a","img/ttl/photos.webp":"9062267c34","img/ttl/santa.webp":"d3abd07bb8","manifest.webmanifest":"f0e8d0020e"}/*END*/;
/* must all arrive, or this version is not installed */
var CORE = ['./', 'index.html', 'manifest.webmanifest', 'img/ff-fist-up.webp', 'img/hero-off.jpg', 'img/ttl/home.webp', 'fonts/berkshire.woff2', 'fonts/figtree.woff2'];   /* not the icons: a phone only needs those while it is being added to a home screen, which is online */
/* nice to have on the phone before anyone taps: fetched one at a time when the page asks ("warm"); a miss is fine */
var EXTRA = ['img/ff-santa.webp', 'img/fun/lit-win.webp', 'img/fun/lit-lamp.webp', 'img/fun/lit-tree.webp', 'img/fun/pk-deer.webp', 'img/fun/pk-snowman.webp', 'img/fun/pk-hat.webp', 'img/fun/pk-elf.webp', 'img/notes/cork.jpg', 'img/notes/garland.webp', 'img/notes/n-cream.webp', 'img/notes/n-mint.webp', 'img/notes/n-yellow.webp', 'img/notes/n-pink.webp', 'img/notes/n-kraft.webp', 'img/notes/n-card.webp', 'img/ttl/notes.webp', 'fonts/caveat.woff2', 'img/ttl/lists.webp', 'img/ttl/games.webp', 'img/ttl/photos.webp', 'img/ttl/santa.webp',
  'img/fun/ftree-s.webp', 'img/fun/room-s.jpg', 'img/tiles/sb.webp', 'img/tiles/nn.webp', 'img/fun/snowball.webp', 'img/fun/splat.webp', 'img/fun/sleigh.webp', 'img/fun/orns.webp',
  'img/hero-lit.jpg', 'img/fun/smoke.webp', 'img/fun/twinkle.webp',
  'img/tiles/bd.webp', 'img/tiles/ff.webp', 'img/tiles/draw.webp', 'img/tiles/char.webp', 'img/tiles/emoji.webp', 'img/tiles/deck.webp', 'img/tiles/triv.webp', 'img/tiles/rank.webp',
  'img/shelf/a.webp', 'img/shelf/b.webp', 'img/shelf/c.webp', 'img/shelf/d.webp', 'img/shelf/p-nutcracker.webp', 'img/shelf/p-snowglobe.webp', 'img/shelf/p-tabletree.webp', 'img/shelf/p-lantern.webp'];

function whole(res, isPage) {   /* the complete file as two copies (one to hand over, one to keep), or a rejection */
  return res.arrayBuffer().then(function (buf) {
    var want = +res.headers.get('Content-Length');
    /* a picture that says how long it is must be that long (the page's own length is not checked: it can arrive packed) */
    if (!buf.byteLength || (!isPage && want && want !== buf.byteLength && !res.headers.get('Content-Encoding'))) throw new Error('short');
    var h = { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream', 'Content-Length': String(buf.byteLength) };
    return [new Response(buf.slice(0), { status: 200, headers: h }), new Response(buf, { status: 200, headers: h })];
  });
}
function fresh(url) { return fetch(new Request(url, { cache: 'reload', credentials: 'same-origin' })); }
var BASE = self.registration.scope;                    /* https://host/ */
function rel(u) { return u.indexOf(BASE) === 0 ? u.slice(BASE.length).replace(/[?#].*$/, '') : null; }
/* the name a file is kept under: with its hash when build.py knows the file, plain otherwise */
function shelf(path) { path = path.replace(/^\.\//, ''); return BASE + path + (ASSETS[path] ? '?h=' + ASSETS[path] : ''); }
function have(path) {     /* this version's copy; else an older version's copy of the very same bytes, moved over */
  var key = shelf(path);
  return caches.open(VERSION).then(function (c) {
    return c.match(key).then(function (hit) {
      if (hit || !ASSETS[path.replace(/^\.\//, '')]) return hit;
      return caches.match(key).then(function (old) { if (!old) return old; return c.put(key, old.clone()).then(function () { return old; }); });
    });
  });
}
function keep(path) {   /* fetch one file fresh and keep it; rejects if it did not arrive whole */
  return fresh(BASE + path.replace(/^\.\//, '')).then(function (res) {
    if (!res || res.status !== 200) throw new Error('status ' + (res && res.status));
    return whole(res, /(^\.\/$|\.html$)/.test(path)).then(function (two) { return caches.open(VERSION).then(function (c) { return c.put(shelf(path), two[1]); }).then(function () { return two[0]; }); });
  });
}
function get1(path) { return have(path).then(function (hit) { return hit || keep(path); }); }

self.addEventListener('install', function (e) {
  /* the page itself is always fetched; pictures and fonts that have not changed are moved over from the older version */
  e.waitUntil(Promise.all(CORE.map(function (f) { return ASSETS[f] ? get1(f) : keep(f); })).then(function () {
    /* the very first install has no older version to wait for; an update waits for the page's "go" */
    if (!self.registration.active) return self.skipWaiting();
  }));
});
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
/* notifications (v43): the Worker sends {title, body, tag, url}; a tap opens the app at url, or tells an open copy to go there */
self.addEventListener('push', function (e) {
  var m = {}; try { m = e.data ? e.data.json() : {}; } catch (x) { m = { body: e.data ? e.data.text() : '' }; }
  if (m.tag === 'ft') self.clients.matchAll({ type: 'window' }).then(function (cs) { cs.forEach(function (c) { c.postMessage({ sync: 1 }); }); });   /* an open app checks for the challenge at once */
  e.waitUntil(self.registration.showNotification(m.title || 'Monroe Xmas', { body: m.body || '', tag: m.tag || 'mh', icon: 'icon-192.png', badge: 'icon-192.png', data: { url: m.url || '/' } }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) if ('focus' in cs[i]) { cs[i].postMessage({ go: url }); return cs[i].focus(); }
    return self.clients.openWindow ? self.clients.openWindow(url) : null;
  }));
});

self.addEventListener('message', function (e) {
  var t = e.data && e.data.t;
  if (t === 'go') { e.waitUntil(self.skipWaiting()); return; }
  if (t === 'tidy') {   /* older versions' shelves go once this one has settled in; what they hold that is still current comes along first */
    var want = {}, p; for (p in ASSETS) want[shelf(p)] = 1;
    e.waitUntil(caches.keys().then(function (keys) {
      keys = keys.filter(function (k) { return k.indexOf('mh-') === 0 && k !== VERSION; });
      return caches.open(VERSION).then(function (cur) {
        return keys.reduce(function (chain, name) {
          return chain.then(function () { return caches.open(name); }).then(function (old) {
            return old.keys().then(function (reqs) {
              return reqs.reduce(function (c2, rq) {
                if (!want[rq.url]) return c2;
                return c2.then(function () { return cur.match(rq.url); }).then(function (hit) { if (hit) return; return old.match(rq).then(function (r) { if (r) return cur.put(rq.url, r); }); });
              }, Promise.resolve());
            });
          })['catch'](function () {}).then(function () { return caches.delete(name); });
        }, Promise.resolve());
      });
    }));
    return;
  }
  if (t === 'warm') {
    e.waitUntil(EXTRA.reduce(function (p, f) { return p.then(function () { return get1(f); })['catch'](function () {}); }, Promise.resolve()));
    return;
  }
  if (t === 'ver' && e.ports && e.ports[0]) e.ports[0].postMessage(VERSION);
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   /* the family store and store pictures go straight to the network */
  if (/\/sw\.js$/.test(url.pathname)) return;
  var isPage = /(\/|index\.html)$/.test(url.pathname);
  if (isPage && req.mode !== 'navigate') return;      /* the app's own "is there a newer version?" check must see the host, not a saved copy */

  if (req.mode === 'navigate') {
    /* The page: the host's copy if it answers within 3.5 seconds, otherwise the saved copy now and the
       host's copy kept for next time (the app notices a newer build by itself and reloads when idle). */
    e.respondWith(new Promise(function (done) {
      var settled = false, timer = 0;
      function saved() { return caches.open(VERSION).then(function (c) { return c.match(BASE); }).then(function (r) { return r || caches.match(BASE); }); }
      function give(r) { if (!settled && r) { settled = true; clearTimeout(timer); done(r); return true; } return false; }
      var net = fetch(req).then(function (res) {
        if (!res || !res.ok) return saved().then(function (r) { give(r || res); });   /* the host hiccuped: show the saved copy */
        return whole(res, true).then(function (two) {
          give(two[0]);
          return caches.open(VERSION).then(function (c) { return c.put(BASE, two[1]); });
        });
      })['catch'](function () { return saved().then(function (r) { if (!give(r)) { settled = true; done(Response.error()); } }); });
      e.waitUntil(net);
      timer = setTimeout(function () { saved().then(give); }, 3500);
    }));
    return;
  }

  /* Everything else (pictures, fonts): this version's saved copy, else fetch it whole and keep it.
     "?r=" on the address means the page is asking again for a picture that failed: skip the saved copy. */
  var path = rel(url.origin + url.pathname), again = url.searchParams.has('r');
  if (path === null) return;
  e.respondWith((again ? Promise.resolve(null) : have(path)).then(function (hit) {
    if (hit) return hit;
    return fresh(req.url).then(function (res) {
      if (!res || res.status !== 200) return res;
      return whole(res).then(function (two) {
        e.waitUntil(caches.open(VERSION).then(function (c) { return c.put(shelf(path), two[1]); })['catch'](function () {}));
        return two[0];
      });
    });
  }));
});
