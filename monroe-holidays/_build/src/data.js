/* ====================================================================
   Content. Edit here; then run python3 monroe-holidays/_build/build.py
   ==================================================================== */
var BUILD = 'mh-v56';
var SYNC_URL = 'https://monroe-holidays.natemonroe21.workers.dev';
/* Nate's own picks, 52 songs chosen yes/no on Dec 4 (the list is in the project doc christmas-playlist-picks.md). Spotify's
   playlist maker takes a short request, so they are two playlists of 26. */
var PLAYLISTS = [
  { name: 'Monroe Christmas', sub: '52 songs: Bing, Nat King Cole and Sinatra, then Bublé, Pentatonix, carols and the new ones', url: 'https://open.spotify.com/playlist/3lgeCdGxzHNfUSObQq3rJ8' }
];
var PEOPLE = ['Nate', 'Courtenay', 'Will', 'Abby', 'Charlie', 'Vivi', 'Amy', 'Grandma', 'Uncle Dave', 'Taylor'];
var KIDS = { Charlie: 1, Vivi: 1 };
/* Lists shared by two people (v33, Nate 12/5): the name on the list, then whose it is. Both add to it, and neither
   is shown who is getting what on it (`owns()` in core.js). */
var JOINT = { 'Nate & Courtenay': ['Nate', 'Courtenay'] };

/* The schedule. Dates are YYYY-MM-DD; leave t empty until the time is set (part is a rough time of day). */
var EVENTS = [
  { id: 'skate13', d: '2026-12-13', t: '', part: 'Afternoon', e: '⛸️', title: 'Ice skating' },
  { id: 'dave', d: '2026-12-22', t: '5:00 PM', part: 'Evening', e: '🎁', title: 'Uncle Dave’s Christmas' },
  { id: 'lights', d: '2026-12-22', t: '7:00 PM', part: 'Evening', e: '✨', title: 'Christmas lights tour', w: 'We leave Uncle Dave’s at 7:00 for a driving tour of the lights in Hughson and Ceres.' },
  { id: 'skate', d: '2026-12-24', t: '10:00 AM', part: 'Morning', e: '⛸️', title: 'Ice skating', w: 'Modesto On Ice. Be there by 9:45. Charlie, Courtenay and Vivi are skating so far; everyone else comes to watch.' },
  { id: 'fondue', d: '2026-12-24', t: '2:30 PM', part: 'Afternoon', e: '🫕', title: 'Fondue dinner', w: 'Come at 2:30 for games and a puzzle. Fondue is at 4:00.', more: ['fondue', 'What we’re dipping', 'What can I dip?'] },
  { id: 'gifts', d: '2026-12-25', t: '10:00 AM', part: 'Morning', e: '🎄', title: 'Presents', w: 'Christmas Day wraps up at 3:00 PM.' }
];

/* Fondue night (v31): the three pots and what goes in each, as Nate gave them on 12/5. The sheet is `fdSheet` in
   fun.js. Ideas from the family are shared entries fd:<id> = {n: the idea, p: which pot, a: who}. */
var FONDUE = [
  { id: 'ch', e: '🧀', name: 'Cheese', f: 'the cheese', items: ['Pretzels', 'Bread', 'Broccoli', 'Cauliflower', 'Red potato wedges'] },
  { id: 'bu', e: '🧈', name: 'Melted butter', f: 'the butter', items: ['Shrimp', 'King crab legs', 'Lobster bites', 'Bread'] },
  { id: 'co', e: '🍫', name: 'Chocolate', f: 'the chocolate', items: ['Bananas', 'Strawberries', 'Angel food cake', 'Brownies', 'Cookies', 'Marshmallows', 'Salami'] }
];

/* Forehead Frenzy and charades decks */
var DECKS = [
  { id: 'movies', name: 'Christmas movies', e: '🎬', w: ['Elf', 'Home Alone', 'The Polar Express', 'A Christmas Story', 'The Grinch', 'Frosty the Snowman', 'The Santa Clause', 'Miracle on 34th Street', 'It’s a Wonderful Life', 'Christmas Vacation', 'A Charlie Brown Christmas', 'The Nightmare Before Christmas', 'Jingle All the Way', 'Arthur Christmas', 'Klaus', 'Frozen', 'The Muppet Christmas Carol', 'White Christmas', 'Home Alone 2', 'Fred Claus', 'Rudolph the Red-Nosed Reindeer', 'A Christmas Carol', 'The Holiday', 'Four Christmases', 'Deck the Halls', 'The Nutcracker', 'Scrooged', 'Noelle', 'Die Hard', 'Love Actually'] },
  { id: 'songs', name: 'Christmas songs', e: '🎶', w: ['Jingle Bells', 'Silent Night', 'Let It Snow', 'Deck the Halls', 'Feliz Navidad', 'All I Want for Christmas Is You', 'Jingle Bell Rock', 'Rockin’ Around the Christmas Tree', 'A Holly Jolly Christmas', 'Santa Claus Is Comin’ to Town', 'Silver Bells', 'White Christmas', 'Last Christmas', 'Here Comes Santa Claus', 'The Little Drummer Boy', 'Joy to the World', 'We Wish You a Merry Christmas', 'The Twelve Days of Christmas', 'Grandma Got Run Over by a Reindeer', 'Up on the Housetop', 'Winter Wonderland', 'Blue Christmas', 'Mele Kalikimaka', 'Run Rudolph Run', 'Sleigh Ride', 'Frosty the Snowman', 'It’s Beginning to Look a Lot Like Christmas', 'O Christmas Tree', 'Away in a Manger', 'Rudolph the Red-Nosed Reindeer'] },
  { id: 'act', name: 'Act it out', e: '🎭', w: ['Ice skating', 'Wrapping a present', 'Building a snowman', 'Decorating the tree', 'Snowball fight', 'Sledding', 'Opening presents', 'Hanging stockings', 'Making hot cocoa', 'Untangling Christmas lights', 'Shoveling snow', 'Christmas caroling', 'Baking cookies', 'Santa stuck in the chimney', 'Eating fondue', 'Writing a letter to Santa', 'Making a snow angel', 'Riding in a sleigh', 'Wearing an ugly sweater', 'Building a gingerbread house', 'A reindeer taking off', 'An elf making toys', 'Catching snowflakes on your tongue', 'Falling on the ice', 'Waiting for Santa', 'Hanging the star on top', 'Kissing under the mistletoe', 'Peeking at presents', 'Mailing Christmas cards', 'Sitting on Santa’s lap'] },
  { id: 'things', name: 'Santa’s workshop', e: '🧸', w: ['Candy cane', 'Snow globe', 'Nutcracker', 'Gingerbread man', 'Stocking', 'Wreath', 'Ornament', 'Tinsel', 'Sleigh', 'Chimney', 'Reindeer', 'Mistletoe', 'Snowflake', 'Mittens', 'Fireplace', 'Elf', 'North Pole', 'Christmas lights', 'Hot cocoa', 'Marshmallow', 'Fruitcake', 'Eggnog', 'Toy train', 'Teddy bear', 'Jingle bell', 'Advent calendar', 'Poinsettia', 'Icicle', 'Wrapping paper', 'Igloo'] },
  { id: 'food', name: 'Holiday food', e: '🍪', w: ['Fondue', 'Eggnog', 'Gingerbread', 'Fruitcake', 'Hot cocoa', 'Sugar cookies', 'Ham', 'Mashed potatoes', 'Pumpkin pie', 'Peppermint bark', 'Tamales', 'Cinnamon rolls', 'Apple cider', 'Fudge', 'Pecan pie', 'Roasted chestnuts', 'Prime rib', 'Candy canes', 'Milk and cookies', 'Popcorn', 'Pancakes', 'Cheese board', 'Mac and cheese', 'Cranberry sauce', 'Stuffing', 'Green bean casserole', 'Dinner rolls', 'Chocolate', 'Whipped cream', 'Marshmallows'] }
];

/* Christmas trivia: q, choices (first one listed is the right one; they're shuffled when shown), k = easy enough for kids */
var TRIVIA = [
  { q: 'How many reindeer pull Santa’s sleigh in “’Twas the Night Before Christmas”?', a: ['Eight', 'Nine', 'Six', 'Twelve'], k: 1 },
  { q: 'Which reindeer is NOT in that poem?', a: ['Rudolph', 'Comet', 'Prancer', 'Vixen'], k: 1 },
  { q: 'Rudolph first appeared in a 1939 booklet given away by which store?', a: ['Montgomery Ward', 'Macy’s', 'Sears', 'Woolworth’s'] },
  { q: 'In “Home Alone,” where is Kevin’s family flying?', a: ['Paris', 'London', 'Florida', 'Rome'], k: 1 },
  { q: 'What do the burglars in “Home Alone” call themselves?', a: ['The Wet Bandits', 'The Sticky Bandits', 'The Midnight Crew', 'The Christmas Crooks'] },
  { q: 'How many sizes does the Grinch’s heart grow?', a: ['Three', 'Two', 'Ten', 'One'], k: 1 },
  { q: 'What is the name of the Grinch’s dog?', a: ['Max', 'Rex', 'Buddy', 'Spot'], k: 1 },
  { q: 'What does Buddy the Elf pour on his spaghetti?', a: ['Maple syrup', 'Hot cocoa', 'Ketchup', 'Eggnog'], k: 1 },
  { q: 'Buddy the Elf’s four main food groups are candy, candy canes, candy corn and…', a: ['Syrup', 'Cookies', 'Cake', 'Gumdrops'] },
  { q: 'In “A Christmas Story,” what does Ralphie want for Christmas?', a: ['A Red Ryder BB gun', 'A bicycle', 'A football', 'A toy train'] },
  { q: 'What prize does Ralphie’s dad win in “A Christmas Story”?', a: ['A leg lamp', 'A car', 'A turkey', 'A television'] },
  { q: 'In “The Polar Express,” what is the first gift of Christmas?', a: ['A sleigh bell', 'A golden ticket', 'A snow globe', 'A cup of cocoa'], k: 1 },
  { q: 'What is Frosty the Snowman’s nose made of?', a: ['A button', 'A carrot', 'A piece of coal', 'A pinecone'], k: 1 },
  { q: 'Poinsettias first come from which country?', a: ['Mexico', 'Brazil', 'Spain', 'India'] },
  { q: 'Which country sends London a giant Christmas tree for Trafalgar Square every year?', a: ['Norway', 'Canada', 'Germany', 'Sweden'] },
  { q: 'Decorating a Christmas tree indoors started in which country?', a: ['Germany', 'England', 'France', 'Italy'] },
  { q: 'What was the first song ever played in space, in 1965?', a: ['Jingle Bells', 'Silent Night', 'Twinkle Twinkle Little Star', 'Fly Me to the Moon'] },
  { q: 'Which song is the best-selling single of all time?', a: ['White Christmas', 'Jingle Bells', 'All I Want for Christmas Is You', 'Silent Night'] },
  { q: 'Who sang “White Christmas” on the record that sold the most?', a: ['Bing Crosby', 'Frank Sinatra', 'Elvis Presley', 'Nat King Cole'] },
  { q: 'What year did Mariah Carey release “All I Want for Christmas Is You”?', a: ['1994', '1989', '1999', '2004'] },
  { q: '“Silent Night” was first sung in 1818 in which country?', a: ['Austria', 'Germany', 'Switzerland', 'England'] },
  { q: 'Counting every day, how many gifts are given in “The Twelve Days of Christmas”?', a: ['364', '78', '144', '12'] },
  { q: 'What is given on the fifth day of Christmas?', a: ['Five golden rings', 'Five calling birds', 'Five geese a-laying', 'Five french hens'], k: 1 },
  { q: 'In Iceland, how many Yule Lads visit before Christmas?', a: ['13', '7', '12', '24'] },
  { q: 'In Italy, which kind old witch brings gifts on the night of January 5?', a: ['La Befana', 'La Strega', 'Nonna Natale', 'La Fata'] },
  { q: 'Who composed the music for “The Nutcracker” ballet?', a: ['Tchaikovsky', 'Mozart', 'Beethoven', 'Bach'] },
  { q: 'Who wrote “A Christmas Carol”?', a: ['Charles Dickens', 'Mark Twain', 'Jane Austen', 'Dr. Seuss'] },
  { q: 'What was the name of Scrooge’s dead business partner?', a: ['Jacob Marley', 'Bob Cratchit', 'Fred Fezziwig', 'Tiny Tim'] },
  { q: 'Counting Marley, how many ghosts visit Scrooge?', a: ['Four', 'Three', 'Two', 'Five'] },
  { q: 'In “It’s a Wonderful Life,” every time a bell rings…', a: ['An angel gets his wings', 'A child gets a toy', 'Santa leaves the North Pole', 'It starts to snow'] },
  { q: 'What is the angel’s name in “It’s a Wonderful Life”?', a: ['Clarence', 'Gabriel', 'George', 'Harry'] },
  { q: 'Which U.S. state has a town named Santa Claus?', a: ['Indiana', 'Alaska', 'Vermont', 'Maine'] },
  { q: 'In real reindeer, who grows antlers?', a: ['Both boys and girls', 'Only boys', 'Only girls', 'Only babies'], k: 1 },
  { q: 'What day is Boxing Day?', a: ['December 26', 'December 24', 'January 1', 'December 23'] },
  { q: 'How many nights does Hanukkah last?', a: ['Eight', 'Seven', 'Twelve', 'Three'], k: 1 },
  { q: 'In Russia, the gift-giver Ded Moroz is called…', a: ['Grandfather Frost', 'Uncle Snow', 'Father Winter', 'Old Man Ice'] },
  { q: 'NORAD started tracking Santa in 1955 because of what?', a: ['A misprinted phone number in a newspaper ad', 'A radar mistake', 'A letter from the President', 'A kid’s science project'] },
  { q: 'How many lights does Clark Griswold put on his house in “Christmas Vacation”?', a: ['25,000', '2,500', '250,000', '10,000'] },
  { q: 'In “A Charlie Brown Christmas,” what kind of tree does Charlie Brown bring back?', a: ['A small, droopy real tree', 'A pink aluminum tree', 'A giant spruce', 'A palm tree'], k: 1 },
  { q: 'What does Santa traditionally get left on the table in the UK?', a: ['Mince pies', 'Fondue', 'Tamales', 'Pancakes'] },
  { q: 'What color is the Grinch?', a: ['Green', 'Red', 'Blue', 'Purple'], k: 1 },
  { q: 'Which plant do people kiss under?', a: ['Mistletoe', 'Holly', 'Poinsettia', 'Ivy'], k: 1 },
  { q: 'Where does Santa live?', a: ['The North Pole', 'The South Pole', 'Iceland', 'Canada'], k: 1 },
  { q: 'What does Rudolph’s nose do?', a: ['It glows red', 'It plays music', 'It sneezes snow', 'It turns blue'], k: 1 }
];

/* Holiday Balderdash: real but strange words. m is the true meaning, written the way a player would. */
var BALDER = [
  { w: 'Tió de Nadal', m: 'A smiling log from Catalonia that kids feed and cover with a blanket, then whack with sticks on Christmas Eve until it “poops out” presents.' },
  { w: 'Caganer', m: 'A little figure of a man squatting to go to the bathroom, hidden in Catalan nativity scenes for good luck.' },
  { w: 'Julebukking', m: 'A Scandinavian custom of dressing in disguise and going door to door between Christmas and New Year’s while neighbors guess who you are.' },
  { w: 'Hogmanay', m: 'The Scottish name for New Year’s Eve and its big celebration.' },
  { w: 'Jólabókaflóð', m: 'Iceland’s “Christmas book flood”: everyone gives books on Christmas Eve and spends the night reading.' },
  { w: 'Jólakötturinn', m: 'The Yule Cat of Iceland, a giant cat said to eat people who didn’t get new clothes for Christmas.' },
  { w: 'Mari Lwyd', m: 'A Welsh tradition of carrying a horse’s skull on a pole, draped in a sheet, from house to house singing for treats.' },
  { w: 'Befana', m: 'A kind old witch in Italy who flies on her broom on January 5 to fill children’s stockings.' },
  { w: 'Lussekatter', m: 'Swedish S-shaped saffron buns with raisins, eaten on St. Lucia’s Day, December 13.' },
  { w: 'Kallikantzaroi', m: 'Greek goblins said to come up from underground and cause mischief during the twelve days of Christmas.' },
  { w: 'Wren Day', m: 'An Irish St. Stephen’s Day custom (December 26) of parading through town in straw costumes and old clothes, playing music.' },
  { w: 'Plough Monday', m: 'The first Monday after Twelfth Night, when English farm workers went back to work, often dragging a decorated plough through the village.' },
  { w: 'Kissing bough', m: 'An English decoration from before Christmas trees: a hoop of evergreens with candles and mistletoe hung from the ceiling.' },
  { w: 'Christingle', m: 'An orange with a candle stuck in it, a red ribbon around it, and sweets on toothpicks, used in children’s Christmas services.' },
  { w: 'Stir-up Sunday', m: 'The last Sunday before Advent, when English families each take a turn stirring the Christmas pudding and make a wish.' },
  { w: 'Barbara branches', m: 'Cherry branches cut on December 4 and put in water indoors so they bloom by Christmas, a German and Austrian custom.' },
  { w: 'Wigilia', m: 'The Polish Christmas Eve supper, which starts when the first star appears and has an extra place set for an unexpected guest.' },
  { w: 'Opłatek', m: 'A thin Christmas wafer that Polish families break and share with each other while trading good wishes.' },
  { w: 'Kutia', m: 'A Ukrainian Christmas Eve dish of wheat berries, poppy seeds and honey.' },
  { w: 'Didukh', m: 'A Ukrainian Christmas decoration made from a sheaf of wheat, standing for the family’s ancestors and the harvest.' },
  { w: 'Joulupukki', m: 'The Finnish Santa Claus; the name means “Yule goat.”' },
  { w: 'Noche de Rábanos', m: 'The “Night of the Radishes” in Oaxaca, Mexico, on December 23, when people carve giant radishes into scenes and figures.' },
  { w: 'Simbang Gabi', m: 'Nine early-morning church services in the Philippines from December 16 to 24.' },
  { w: 'Parol', m: 'A bright star-shaped lantern hung in the Philippines at Christmas.' },
  { w: 'Kūčios', m: 'The Lithuanian Christmas Eve supper of twelve meatless dishes.' },
  { w: 'Grýla', m: 'A giant troll mother in Icelandic folklore who comes down from the mountains at Christmas looking for naughty children.' },
  { w: 'Bredele', m: 'Small Christmas cookies from Alsace, in France, baked in many shapes and flavors through Advent.' },
  { w: 'Kransekake', m: 'A Norwegian and Danish cake made of almond rings stacked into a tall cone.' },
  { w: 'Snapdragon', m: 'A Victorian Christmas parlor game: snatching raisins out of a bowl of burning brandy and eating them.' },
  { w: 'Wassailing the orchard', m: 'An English Twelfth Night custom of singing and shouting to apple trees and pouring cider on their roots for a good harvest.' },
  { w: 'Hodening', m: 'An old Kent, England custom of carrying a wooden horse’s head with snapping jaws from house to house at Christmas.' },
  { w: 'Tamalada', m: 'A party where family and friends get together to make a big batch of tamales for Christmas.' },
  { w: 'Las Posadas', m: 'Nine nights of processions from December 16 to 24, acting out Mary and Joseph’s search for a place to stay.' },
  { w: 'Klausjagen', m: 'A Swiss St. Nicholas Eve parade in Küssnacht with huge glowing paper hats lit from inside and lots of cowbells.' },
  { w: 'Speculaas', m: 'Thin, crunchy Dutch spice cookies pressed into wooden molds with pictures on them.' },
  { w: 'Pōhutukawa', m: 'New Zealand’s “Christmas tree,” a coastal tree that blooms bright red in December.' }
];

/* Emoji guess: e, answer */
/* Uncle Dave's trivia cards (v48, 12/12): read from photos of his card decks (three sets). The answers are the
   cards' own, except where marked "fixed": Benjamin Harrison, not Franklin Pierce, had the first White House tree
   (White House Historical Association); the ballet is "The Nutcracker"; Schulz and Claus spelled right; two lines
   finished. "Who wrote A Christmas Carol?" was on two cards and is here once. [question, answer] */
var TRIVIA_CARDS = [
  ['How do you say “Merry Christmas” in Spanish?', 'Feliz Navidad'],
  ['What is a Tannenbaum?', 'A Christmas tree (German)'],
  ['The three wise men brought baby Jesus gold, frankincense and ____.', 'Myrrh'],
  ['In “A Christmas Story,” what warning does everyone keep giving Ralphie about the gift he wants?', '“You’ll shoot your eye out!”'],
  ['Who wrote “A Christmas Story”?', 'Jean Shepherd'],
  ['Who wrote “Little Women”?', 'Louisa May Alcott'],
  ['Who wrote “Miracle on 34th Street”?', 'Valentine Davies'],
  ['In “How the Grinch Stole Christmas,” who catches the Grinch taking the family’s Christmas tree and asks him why?', 'Cindy Lou Who'],
  ['Who wrote “How the Grinch Stole Christmas”?', 'Dr. Seuss (Theodor Geisel)'],
  ['Sing the next line: “Ho, ho, ho, who wouldn’t go? Ho, ho, ho, who wouldn’t go?”', '“Up on the housetop, click, click, click…”'],
  ['What is traditionally added to a Christmas tree to make it look like moonlight shining through the branches?', 'Lights (the card’s answer; some say tinsel)'],
  ['Before electricity, what was used to light up Christmas trees?', 'Candles'],
  ['Name a popular main dish at Christmas dinner that often has a bread filling called stuffing or dressing.', 'Turkey'],
  ['Name two popular Christmas pies.', 'Any two: apple, mince (mincemeat), pecan, pumpkin, sweet potato'],
  ['What Christmas dessert is made with dried citrus, cherries and nuts?', 'Fruitcake'],
  ['When Santa laughs, his belly shakes like what?', 'A bowl full of jelly'],
  ['What does Santa exclaim as he drives out of sight in “A Visit from St. Nicholas”?', '“Happy Christmas to all, and to all a good night!”'],
  ['In “The Twelve Days of Christmas,” how many swans were a-swimming?', 'Seven'],
  ['In “The Twelve Days of Christmas,” how many pipers were piping?', 'Eleven'],
  ['A popular red Christmas flower.', 'Poinsettia'],
  ['True or false: reindeer and caribou are the same animal.', 'True'],
  ['I am furry and cuddly. There are lots of books about me. I am a popular Christmas present. I am named after a U.S. president. Who am I?', 'A teddy bear'],
  ['What is a bûche de Noël?', 'A cake shaped like a Yule log'],
  ['I was selfish during my life. Now I am a ghost. I appeared on Christmas Eve to my old business partner Ebenezer. Who am I?', 'Jacob Marley'],
  ['By tradition, if you stand beneath a sprig of this plant, you just might get a kiss.', 'Mistletoe'],
  ['What color are mistletoe berries?', 'White'],
  ['The tradition of lighting the national Christmas tree at the White House in public celebration was started by which president in 1923?', 'Calvin Coolidge'],
  ['In what year was the National Living Christmas Tree planted?', '1924'],
  ['In the southwestern U.S., Santa finds his way by rows of lit candles inside paper bags. What are they called?', 'Luminarias'],
  ['What is the name for small southwestern Christmas pies?', 'Empanaditas'],
  ['The lighting of an enormous Christmas tree at what New York City location began in 1931?', 'Rockefeller Center'],
  ['Name the small red fruit often served in a cold sauce or salad with Christmas dinner.', 'Cranberries'],
  ['True or false: a fresh cranberry will bounce if you drop it.', 'True'],
  ['Who said, “Bah! Humbug!”?', 'Ebenezer Scrooge'],
  ['Sing the next line: “Jingle bells, jingle bells…”', '“Jingle all the way!”'],
  ['According to tradition, how does Santa get back up the chimney?', 'He lays his finger beside his nose'],
  ['I have six children, and two of them are twins. My wife and I are poor, but I am a happy man. I work for a mean old miser. Who am I?', 'Bob Cratchit'],
  ['Which movie boy asks a mall Santa to tell Santa that instead of presents this year, he just wants his family back?', 'Kevin McCallister (“Home Alone”)'],
  ['Finish the movie title: “Home ____”', 'Alone'],
  ['Who said, “I will honour Christmas in my heart, and try to keep it all the year”?', 'Ebenezer Scrooge'],
  ['Who wrote “A Christmas Carol”?', 'Charles Dickens'],
  ['Who said, “Christmas won’t be Christmas without any presents”?', 'Jo March (“Little Women”)'],
  ['Sing the next line: “Here we come a-wassailing among the leaves so green…”', '“Here we come a-wand’ring, so fair to be seen”'],
  ['Sing the next line: “Up on the housetop reindeer pause…”', '“Out jumps good old Santa Claus”'],
  ['Cranberries are threaded on string and used for what?', 'Decorating a Christmas tree'],
  ['Name a popular main dish at Christmas dinner that is often served with cloves and pineapple slices.', 'Ham'],
  ['Name the holiday candy, usually made with chocolate, that is often shipped as a gift.', 'Fudge'],
  ['What popular ingredient is sometimes added to fudge?', 'Nuts'],
  ['Name the rich, hot sauce usually poured over a scoop of mashed potatoes.', 'Gravy'],
  ['What is Christmas gravy usually made with?', 'Broth or drippings from the turkey, beef or other main dish'],
  ['What is often used on a gingerbread house as snow?', 'Marshmallows or coconut (icing counts too)'],
  ['Finish the movie title: “It’s a ____ Life”', 'Wonderful'],
  ['Sing the next line: “O Christmas tree, O Christmas tree…”', '“Thy leaves are so unchanging” (or “How lovely are thy branches”)'],
  ['Sing the next line: “See the blazing Yule before us, fa-la-la-la-la, la-la-la-la…”', '“Strike the harp and join the chorus, fa-la-la-la-la, la-la-la-la”'],
  ['Who said, “God bless us, every one!”?', 'Tiny Tim (Cratchit)'],
  ['Who said, “Christmas isn’t just a day, it’s a frame of mind,” in “Miracle on 34th Street”?', 'Kris Kringle (Santa Claus)'],
  ['Sing the next line: “Silent night, holy night…”', '“All is calm, all is bright”'],
  ['What is the name of the traditional Christmas ballet?', '“The Nutcracker”'],
  ['Who wrote the music for “The Nutcracker”?', 'Pyotr (Peter) Tchaikovsky'],
  ['Name two candies used to decorate a gingerbread house.', 'Any two: gumdrops, licorice, candy canes, peppermints, lollipops'],
  ['My cheeks are like roses. My eyes twinkle. I have a white beard. When I laugh, my belly shakes like jelly. Who am I?', 'Santa Claus'],
  ['I am a wealthy and selfish old man. I need to learn the true meaning of Christmas. Who am I?', 'Ebenezer Scrooge'],
  ['Sing the next line: “It came upon the midnight clear, that glorious song of old…”', '“From angels bending near the earth to touch their harps of gold”'],
  ['What candy was traditionally given to children to keep them quiet at Christmas Eve services?', 'Candy canes'],
  ['According to tradition, what prickly plant symbolizes good luck at Christmas?', 'Holly'],
  ['What are traditional Christmas songs called?', 'Carols'],
  ['What color are holly berries?', 'Red'],
  ['This calendar counts down the days until Christmas, with a prize behind each number.', 'An Advent calendar'],
  ['Who said, “I just had to do it. My hair grows awfully fast. Say ‘Merry Christmas!’ Jim, and let’s be happy”?', 'Della Young (“The Gift of the Magi”)'],
  ['Who wrote “The Gift of the Magi”?', 'O. Henry'],
  ['Sing the next line: “On the first day of Christmas, my true love gave to me…”', '“A partridge in a pear tree”'],
  ['Name three of Santa’s reindeer whose names start with D.', 'Dasher, Dancer and Donner'],
  ['Who was the first president to put up a Christmas tree in the White House?', 'Benjamin Harrison, in 1889 (the card said Franklin Pierce; historians credit Harrison)'],
  ['What is the tradition of walking around the neighborhood singing Christmas songs called?', 'Caroling'],
  ['In what country did the Advent calendar begin?', 'Germany'],
  ['What is the main ingredient in eggnog?', 'Milk (with eggs)'],
  ['Name the spice most often used in eggnog.', 'Nutmeg'],
  ['Name the Christmas treat often shaped like people or houses.', 'Gingerbread'],
  ['What treat is traditionally left out for Santa?', 'Cookies (and milk)'],
  ['On the first day of Christmas, what bird might be found in a pear tree?', 'A partridge'],
  ['What spice gives gingerbread its flavor?', 'Ginger'],
  ['I used to walk with a crutch. One Christmas my dad’s boss decided to help my family. I said, “God bless us, every one.” Who am I?', 'Tiny Tim (Cratchit)'],
  ['It is better to give than to ____.', 'Receive'],
  ['I am in a meadow. It’s a winter wonderland. Sometimes children knock me down. Who am I?', 'A snowman (“Parson Brown,” or a circus clown)'],
  ['I met an angel on Christmas Eve. I helped him get his wings. I live in Bedford Falls. Who am I?', 'George Bailey'],
  ['What is traditionally hung on the fireplace mantel?', 'Stockings'],
  ['Who said, “Isn’t there anyone who knows what Christmas is all about?”', 'Charlie Brown'],
  ['Who wrote “A Charlie Brown Christmas”?', 'Charles M. Schulz'],
  ['In “It’s a Wonderful Life,” who tells her daddy that every time a bell rings, an angel gets his wings?', 'Zuzu Bailey'],
  ['Finish the phrase: “Nuttier than a ____.”', 'Fruitcake'],
  ['Which TV talk-show host used to say there is only one fruitcake in the world, and families pass it back and forth each Christmas?', 'Johnny Carson'],
  ['Name the Christmas candy made with sugar, corn syrup and nuts, poured onto trays to harden.', 'Peanut brittle'],
  ['What do bad boys and girls get in their stockings?', 'A lump of coal'],
  ['Who finally wonders whether Christmas might not come from a store, and might mean a little bit more?', 'The Grinch'],
  ['Who said, “Happy Christmas to all, and to all a good night!”?', 'St. Nicholas (Santa Claus)'],
  ['Sing the next line: “Dashing through the snow, in a one-horse open sleigh…”', '“O’er the fields we go, laughing all the way”'],
  ['What sweet, hot drink is most often served to Christmas carolers?', 'Cocoa (hot chocolate)'],
  ['Name a tasty treat often added to hot cocoa.', 'Marshmallows']
];
/* Uncle Dave's Christmas jigsaw puzzles on Jigidi (v53, 12/15; Dave sent the list through Nate): [title, Jigidi id, pieces].
   Since v54 each card shows Dave's own puzzle picture: Jigidi's thumbnail (cdn1.jigidi.com/thumbs/<ID>/l), saved as
   img/jig/<n>.webp; the piece counts were read off the puzzle pages on 12/15. */
var JIGSAWS = [
  ['Christmas Skaters', 'od0r2t6f', 42], ['Santa in Spectacles', 'jlwt0xbf', 48], ['Grandma’s Christmas Cookie Tin', 'o91mp660', 45],
  ['Santa’s Steampunk Goose', 'lh9dubsi', 54], ['Holiday Express over the Bridge', 'oolggcpb', 45], ['Christmas Train on the Viaduct', '60r48pge', 48],
  ['Santa and Mrs. Claus Sharing Cocoa', 't17d1x52', 48], ['Christmas Train over the Bridge', 'uozpjb9v', 48], ['Elf Checking on the Reindeer', 'mlyv3x1d', 54],
  ['Polar Bear Cubs Building a Snowman', '0i6vd2in', 49], ['Yule Goat in the Snowy Village', 'jc9oz1cf', 49], ['Hanukkah Dinner Table', 'tp737gtj', 45],
  ['Teddy Bears at the Toy Shop Window', 'nxy6emb2', 48], ['Christmas Baking by the Tree', '85wgapcj', 48], ['Snowy Cottage by the Stream', '0g5xl1xl', 48]
];
var EMOJI = [
  ['🏠😱🧒', 'Home Alone'], ['⛄🎩✨', 'Frosty the Snowman'], ['🧝🍝🍁', 'Elf'], ['🚂❄️🎫', 'The Polar Express'],
  ['💚😠🎄', 'The Grinch'], ['🔴👃🦌', 'Rudolph the Red-Nosed Reindeer'], ['👻👻👻💰', 'A Christmas Carol'],
  ['🔔👼🪽', 'It’s a Wonderful Life'], ['🎃💀🎄', 'The Nightmare Before Christmas'], ['❄️👸⛄', 'Frozen'],
  ['🔔🔔🪨', 'Jingle Bell Rock'], ['🤫🌙', 'Silent Night'], ['🎅🛷🏙️', 'Santa Claus Is Comin’ to Town'],
  ['🌨️🌨️🌨️', 'Let It Snow'], ['🥁👦', 'The Little Drummer Boy'], ['💙🎄', 'Blue Christmas'], ['🎄🎸🕺', 'Rockin’ Around the Christmas Tree'],
  ['👵🦌💥', 'Grandma Got Run Over by a Reindeer'], ['🛷🚗💡', 'Christmas Vacation'], ['🔫👁️📻', 'A Christmas Story'],
  ['🎅🕵️‍♂️⚖️', 'Miracle on 34th Street'], ['🐻🎶🎄', 'The Muppet Christmas Carol'], ['🦃🎄🥶', 'Winter Wonderland'], ['🐥🐥🐥🐥🐥💍', 'The Twelve Days of Christmas']
];

/* Santa's night: where it's just past midnight. [place, longitude, latitude, UTC offset on Christmas Eve] */
var SANTA_STOPS = [
  ['Kiritimati', -157.4, 1.9, 14], ['Tonga', -175.2, -21.1, 13], ['Auckland', 174.8, -36.8, 13], ['Fiji', 178.4, -18.1, 12],
  ['Sydney', 151.2, -33.9, 11], ['Brisbane', 153, -27.5, 10], ['Tokyo', 139.7, 35.7, 9], ['Seoul', 127, 37.6, 9], ['Beijing', 116.4, 39.9, 8],
  ['Manila', 121, 14.6, 8], ['Bangkok', 100.5, 13.8, 7], ['Dhaka', 90.4, 23.8, 6], ['New Delhi', 77.2, 28.6, 5.5], ['Dubai', 55.3, 25.2, 4],
  ['Moscow', 37.6, 55.8, 3], ['Nairobi', 36.8, -1.3, 3], ['Cairo', 31.2, 30, 2], ['Cape Town', 18.4, -33.9, 2], ['Rome', 12.5, 41.9, 1],
  ['Paris', 2.35, 48.9, 1], ['London', -0.1, 51.5, 0], ['Reykjavik', -21.9, 64.1, 0], ['the Azores', -25.7, 37.7, -1],
  ['Rio de Janeiro', -43.2, -22.9, -3], ['Buenos Aires', -58.4, -34.6, -3], ['Halifax', -63.6, 44.6, -4], ['New York', -74, 40.7, -5],
  ['Chicago', -87.6, 41.9, -6], ['Denver', -105, 39.7, -7], ['California', -120.9, 37.5, -8], ['Anchorage', -149.9, 61.2, -9],
  ['Honolulu', -157.9, 21.3, -10], ['American Samoa', -170.7, -14.3, -11]
];

/* Family Favorites (Games): the starting lists people rank from. They can add their own. */
var RANK_MOVIES = ["Elf", "Home Alone", "National Lampoon's Christmas Vacation", "A Christmas Story", "It's a Wonderful Life", "How the Grinch Stole Christmas (cartoon)", "How the Grinch Stole Christmas (Jim Carrey)", "The Polar Express", "Rudolph the Red-Nosed Reindeer", "A Charlie Brown Christmas", "Frosty the Snowman", "Miracle on 34th Street", "White Christmas", "The Santa Clause", "The Muppet Christmas Carol", "Home Alone 2", "Die Hard", "Love Actually", "The Holiday", "Klaus", "Arthur Christmas", "The Nightmare Before Christmas", "Jingle All the Way", "Scrooged", "The Christmas Chronicles", "Noelle", "Fred Claus", "Four Christmases", "The Family Stone", "Office Christmas Party"];
var RANK_SONGS = ["White Christmas", "The Christmas Song", "All I Want for Christmas Is You", "Last Christmas", "Rockin' Around the Christmas Tree", "Jingle Bell Rock", "It's the Most Wonderful Time of the Year", "It's Beginning to Look a Lot Like Christmas", "Let It Snow", "Winter Wonderland", "Sleigh Ride", "Jingle Bells", "Rudolph the Red-Nosed Reindeer", "Frosty the Snowman", "Feliz Navidad", "O Holy Night", "Silent Night", "Carol of the Bells", "Mary, Did You Know?", "Have Yourself a Merry Little Christmas", "I'll Be Home for Christmas", "Blue Christmas", "Santa Baby", "Holly Jolly Christmas", "Santa Claus Is Comin' to Town", "Christmas (Baby Please Come Home)", "Baby, It's Cold Outside", "You're a Mean One, Mr. Grinch", "Linus and Lucy", "Christmas Tree Farm", "Underneath the Tree", "Mele Kalikimaka", "Little Saint Nick", "Run Rudolph Run", "Do You Hear What I Hear?", "Joy to the World"];

/* ====================================================================
   The playful layer (v14). The code is in fun.js.
   ==================================================================== */
/* Dad jokes for the countdown: tap the number of sleeps for the next one. [setup, punchline] */
var JOKES = [
  ['What do you call an elf who sings?', 'A wrapper.'],
  ['Why did the Christmas tree go to the barber?', 'It needed a trim.'],
  ['What do snowmen eat for breakfast?', 'Ice Krispies.'],
  ['What do you get when you cross a snowman and a vampire?', 'Frostbite.'],
  ['Why was the snowman digging through the bag of carrots?', 'He was picking his nose.'],
  ['What’s every elf’s favorite kind of music?', 'Wrap.'],
  ['What do you call a broke Santa?', 'Saint Nickel-less.'],
  ['Why does Santa have three gardens?', 'So he can ho, ho, ho.'],
  ['What do reindeer hang on their Christmas trees?', 'Horn-aments.'],
  ['How does a snowman get around?', 'He rides an icicle.'],
  ['What falls at the North Pole and never gets hurt?', 'Snow.'],
  ['What do you call a snowman with a six-pack?', 'An abdominal snowman.'],
  ['Why don’t you ever see Santa in the hospital?', 'He has private elf care.'],
  ['What’s a Christmas tree’s favorite candy?', 'Orna-mints.'],
  ['Where does a snowman keep his money?', 'In a snow bank.'],
  ['What did one snowman say to the other?', '“Do you smell carrots?”'],
  ['Why did the gingerbread man go to the doctor?', 'He was feeling crumby.'],
  ['What do you call a cat on the beach at Christmas?', 'Sandy Claws.'],
  ['What kind of photos do elves take?', 'Elfies.'],
  ['How do sheep say Merry Christmas?', 'Fleece Navidad.'],
  ['What do you call an old snowman?', 'Water.'],
  ['Why did the ornament get in trouble at school?', 'It kept hanging around.'],
  ['What does Santa get if he’s stuck in a chimney?', 'Claus-trophobia.'],
  ['What do you call Santa when he stops moving?', 'Santa Pause.'],
  ['Why are Christmas trees so bad at knitting?', 'They keep dropping their needles.'],
  ['What does a gingerbread man put on his bed?', 'Cookie sheets.'],
  ['What do you get if you eat the Christmas decorations?', 'Tinsel-itis.'],
  ['How much did Santa pay for his sleigh?', 'Nothing. It was on the house.'],
  ['What’s the best Christmas present ever?', 'A broken drum. You can’t beat it.'],
  ['Why did the turkey join the band?', 'It had the drumsticks.'],
  ['What do elves learn in school?', 'The elf-abet.'],
  ['What did the stamp say to the Christmas card?', '“Stick with me and we’ll go places.”'],
  ['What do snowmen call their kids?', 'Chill-dren.'],
  ['Why did Santa go to music school?', 'To work on his wrapping.'],
  ['What do you call a kid who doesn’t believe in Santa?', 'A rebel without a Claus.'],
  ['Why is it always so cold at Christmas?', 'Because it’s Decembrrr.'],
  ['What did the peanut butter say to the grape at Christmas?', '“’Tis the season to be jelly.”'],
  ['What do you call a snowman in July?', 'A puddle.'],
  ['Who brings presents to baby sharks?', 'Santa Jaws.'],
  ['What do monkeys sing at Christmas?', '“Jungle Bells.”'],
  ['Why did the elf put his bed in the fireplace?', 'He wanted to sleep like a log.'],
  ['What’s red, white and blue at Christmas?', 'A sad candy cane.'],
  ['What do you call an elf wearing earmuffs?', 'Anything you want. He can’t hear you.'],
  ['What’s a parent’s favorite Christmas carol?', '“Silent Night.”'],
  ['Why does Scrooge love reindeer?', 'Every buck is dear to him.'],
  ['What do you get when Santa plays detective?', 'Santa Clues.'],
  ['What’s a snowman’s favorite drink?', 'Iced tea.'],
  ['Why do mummies like Christmas so much?', 'All the wrapping.']
];

/* The family tree: the 16 ornaments, in the order they sit on img/fun/orns.webp (4 across, 4 down).
   TREE_MASK says where an ornament may hang: 40 x 55 cells over the tree picture, 1 = branch, as hex. */
var ORNS = ['Red ball', 'Gold ball', 'Green ball', 'Snowflake ball', 'Silver ball', 'Peppermint ball', 'Gold star', 'Bell', 'Gingerbread man', 'Candy cane', 'Snowflake', 'Cardinal', 'Pine cone', 'Present', 'Rocking horse', 'Icicle'];
var TREE_MASK = '00000000000000000000000000000000000000000000000000000000000000001000000000380000000038000000007e000000007e00000000fe00000001ff80000000ff80000001ff80000007ffc0000007ffe0000007fff0000007ffe000001fff8000001ffff800000ffff800001ffff000003ffff800017fffff00007ffffc00001ffff800001ffff80000ffffff0001ffffff0003ffffffe001ffffff8000fffffe0001fffffe0007ffffffc007ffffffe003ffffffe003ffffffc003ffffffe007ffffffe00fffffffe01ffffffffc0ffffffff003ffffffe003ffffffc001bffff800000ffff0000007ffe0000007ffc0000007ffc0000007ffc0000007ffc0000003ff80000003ff80000000000000';

/* Charlie's and Vivi's own Home (v27; `kidHome` in fun.js). KID_EV: what each schedule item says on their page
   (v = Vivi's early-reader words, c = Charlie's). KID_JOKES: the jokes on their page (none about not believing in Santa).
   KID_SAY: the lines recorded in one British voice, audio/k/<id>.mp3, with the words each recording says. A recording
   is played only while the words on the page still match it; anything else is read by the phone's own voice, so after
   changing a line here, record it again (CLAUDE.md says how) or it falls back to that voice. */
var KID_EV = {
  skate13: { v: 'Ice skating day! Hold a hand and glide.', c: 'Ice skating in the afternoon! Bend your knees, look ahead, and if you fall, get up laughing.' },
  dave: { v: 'Christmas with Uncle Dave! Hooray!', c: 'It’s Uncle Dave’s Christmas. Bring your best Christmas cheer.' },
  skate: { v: 'We go ice skating! Bend your knees. Glide like a penguin.', c: 'Ice skating on Christmas Eve! Bend your knees, look ahead, and if you fall, get up laughing.' },
  fondue: { v: 'Fondue for dinner! Dip your food. Yum!', c: 'Fondue dinner. Everything gets dipped. If your food falls in the pot, you have to tell a joke.' },
  lights: { v: 'We drive to see the Christmas lights! So many lights. Wow!', c: 'Christmas lights tour! We drive around town, and everyone votes for the best house.' },
  gifts: { v: 'It is Christmas morning. Time for presents!', c: 'Christmas morning. Presents! Take turns, say thank you, and save the paper for a wrapping paper snowball fight.' }
};
var KID_JOKES = [
  ['What do you call an elf who sings?', 'A wrapper!'],
  ['What do snowmen eat for breakfast?', 'Ice Krispies!'],
  ['Why was the snowman digging through the bag of carrots?', 'He was picking his nose!'],
  ['What do reindeer hang on their Christmas trees?', 'Horn-aments!'],
  ['How does a snowman get around?', 'He rides an icicle!'],
  ['What falls at the North Pole and never gets hurt?', 'Snow!'],
  ['Where does a snowman keep his money?', 'In a snow bank!'],
  ['What did one snowman say to the other?', 'Do you smell carrots?'],
  ['Why did the gingerbread man go to the doctor?', 'He was feeling crumby!'],
  ['What kind of photos do elves take?', 'Elfies!'],
  ['What do you call an old snowman?', 'Water!'],
  ['What does a gingerbread man put on his bed?', 'Cookie sheets!'],
  ['What do elves learn in school?', 'The elf-abet!'],
  ['What do snowmen call their kids?', 'Chill-dren!'],
  ['What do you call a snowman in July?', 'A puddle!'],
  ['Who brings presents to baby sharks?', 'Santa Jaws!'],
  ['Why does Santa have three gardens?', 'So he can ho, ho, ho!'],
  ['What is a Christmas tree’s favorite candy?', 'Orna-mints!'],
  ['Why did the ornament get in trouble at school?', 'It kept hanging around!'],
  ['How do sheep say Merry Christmas?', 'Fleece Navidad!']
];
var NUMW = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
var KID_TREE = 'Hang one ornament on the family tree today.';
function kidSleepLine(n) { return n === 0 ? 'Merry Christmas! Today is the day!' : n === 1 ? 'Only one sleep until Christmas! Santa comes tonight!' : 'Only ' + (NUMW[n] || n) + ' sleeps until Christmas!'; }
var KID_SAY = (function () {
  var o = { tree: KID_TREE }, i;
  for (i = 0; i <= 20; i++) o['s' + i] = kidSleepLine(i);
  for (i = 0; i < 20; i++) o['j' + i] = KID_JOKES[i][0] + ' ' + KID_JOKES[i][1];
  ['skate13', 'dave', 'skate', 'fondue', 'lights', 'gifts'].forEach(function (e) { o['e-' + e + '-v'] = KID_EV[e].v; o['e-' + e + '-c'] = KID_EV[e].c; });
  return o;
})();
var KID_SIL = 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//OEwAAAAAAAAAAAAEluZm8AAAAPAAAABwAAAhAAdHR0dHR0dHR0dHR0dHSLi4uLi4uLi4uLi4uLi6KioqKioqKioqKioqKiurq6urq6urq6urq6urq60dHR0dHR0dHR0dHR0dHo6Ojo6Ojo6Ojo6Ojo6P//////////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQEIAAAAAAAAAIQM80nqAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//MkxAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxCMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxEYAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxGkAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxIwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxK8AAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxNIAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';

/* The naughty-or-nice scanner. Charlie and Vivi (KIDS) always come out nice; grown-ups sometimes get
   "naughty-ish" with a way back. Keep every line gentle and silly: no real behavior, nobody singled out. */
var NN_NICE = [
  'Shared the last cookie. After one bite, but still.',
  'Said thank you to the mail carrier.',
  'Hung up a coat without being asked. Once. It counts.',
  'Let someone else pick the movie.',
  'Fed the dog on time. The dog confirms.',
  'Sang carols loudly and only a little off key.',
  'Carried the groceries in one trip.',
  'Gave a hug that lasted at least four seconds.',
  'Left the last candy cane for someone else.',
  'Only shook two presents.',
  'Laughed at a dad joke on purpose.',
  'Brushed for the whole two minutes.',
  'Did not peek. Probably.',
  'Was kind when nobody was looking. Santa was looking.',
  'Put the cap back on the toothpaste.',
  'Shared the good blanket.',
  'Said “good game” and meant it.',
  'Helped find the tape. Twice.'
];
var NN_NAUGHTY = [
  'Ate the cookies that were left out for Santa.',
  'Said “five more minutes” eleven times.',
  'Hid the good chocolate behind the vegetables.',
  'Re-gifted a candle. Santa knows which one.',
  'Pretended not to hear “whose turn is it to do the dishes?”',
  'Peeked at a present, then rewrapped it badly.',
  'Turned up the heat and blamed someone else.',
  'Skipped ahead in the Christmas playlist.',
  'Put the empty eggnog carton back in the fridge.',
  'Snored through the Christmas movie.',
  'Took the comfy chair and called it “saving it.”',
  'Told a dad joke at the dinner table. Again.'
];
var NN_FIX = [
  'One chore, one hug, zero complaints.',
  'Let a kid win the next game.',
  'Do the dishes before anyone asks.',
  'Share the good chocolate. All of it.',
  'Wear the ugly sweater with pride.',
  'Read one extra bedtime story.',
  'Make the cocoa for everybody.'
];
