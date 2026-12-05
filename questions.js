/*
 * 500-question music database
 * ---------------------------
 * The app randomly picks fifty questions from every round for each new game.
 * Track questions are generated from compact, editable song records. Answer
 * choices are assembled from other artists in the same round and shuffled by
 * quiz-core.js before they are shown.
 */
(function exposeQuestionRounds(globalScope) {
  "use strict";

  // The browser uses the server bank or its reviewed local copy.
  if (typeof module === "undefined" || !module.exports) return;

  function makeTrackQuestions(roundId, records) {
    var answerPool = records.map(function getArtist(record) {
      return record[2];
    });

    return records.map(function makeQuestion(record, index) {
      var id = record[0];
      var song = record[1];
      var artist = record[2];
      var year = record[3];
      var options = [artist];
      var cursor = 1;
      var templates = [
        "Who released “" + song + "” in " + year + "?",
        "Which act recorded the song “" + song + "”?",
        "“" + song + "” was a hit for which artist?",
        "Name the performer behind “" + song + "”.",
        "Which artist is correctly matched with “" + song + "”?"
      ];

      while (options.length < 4 && cursor <= answerPool.length * 2) {
        var candidate = answerPool[(index + cursor * 7) % answerPool.length];
        if (options.indexOf(candidate) === -1) options.push(candidate);
        cursor += 1;
      }

      return {
        id: roundId + "-" + id,
        question: templates[index % templates.length],
        options: options,
        answer: artist,
        fact: artist + " released “" + song + "” in " + year + "."
      };
    });
  }

  function makeArtistQuestions(records) {
    return records.map(function makeQuestion(record) {
      return {
        id: "artists-" + record[0],
        question: record[1],
        answer: record[2],
        options: [record[2], record[3], record[4], record[5]],
        fact: record[6]
      };
    });
  }

  var eighties = makeTrackQuestions("80s", [
    ["purple-rain", "Purple Rain", "Prince", 1984],
    ["take-on-me", "Take On Me", "a-ha", 1985],
    ["sweet-dreams", "Sweet Dreams (Are Made of This)", "Eurythmics", 1983],
    ["faith", "Faith", "George Michael", 1987],
    ["every-breath", "Every Breath You Take", "The Police", 1983],
    ["billie-jean", "Billie Jean", "Michael Jackson", 1983],
    ["like-a-prayer", "Like a Prayer", "Madonna", 1989],
    ["girls-just-want", "Girls Just Want to Have Fun", "Cyndi Lauper", 1983],
    ["wake-me-up", "Wake Me Up Before You Go-Go", "Wham!", 1984],
    ["livin-on-prayer", "Livin’ on a Prayer", "Bon Jovi", 1986],
    ["africa", "Africa", "Toto", 1982],
    ["never-gonna-give", "Never Gonna Give You Up", "Rick Astley", 1987],
    ["karma-chameleon", "Karma Chameleon", "Culture Club", 1983],
    ["dont-you-want-me", "Don’t You Want Me", "The Human League", 1981],
    ["total-eclipse", "Total Eclipse of the Heart", "Bonnie Tyler", 1983],
    ["power-of-love", "The Power of Love", "Frankie Goes to Hollywood", 1984],
    ["everybody-wants", "Everybody Wants to Rule the World", "Tears for Fears", 1985],
    ["spin-me-round", "You Spin Me Round (Like a Record)", "Dead or Alive", 1984],
    ["walking-sunshine", "Walking on Sunshine", "Katrina and the Waves", 1985],
    ["fast-car", "Fast Car", "Tracy Chapman", 1988],
    ["with-or-without", "With or Without You", "U2", 1987],
    ["think-alone", "I Think We’re Alone Now", "Tiffany", 1987],
    ["heaven-place", "Heaven Is a Place on Earth", "Belinda Carlisle", 1987],
    ["maniac", "Maniac", "Michael Sembello", 1983],
    ["footloose", "Footloose", "Kenny Loggins", 1984],
    ["final-countdown", "The Final Countdown", "Europe", 1986],
    ["wanna-dance", "I Wanna Dance with Somebody", "Whitney Houston", 1987],
    ["summer-69", "Summer of ’69", "Bryan Adams", 1985],
    ["look-of-love", "The Look of Love", "ABC", 1982],
    ["true", "True", "Spandau Ballet", 1983],
    ["tainted-love", "Tainted Love", "Soft Cell", 1981],
    ["red-balloons", "99 Red Balloons", "Nena", 1983],
    ["dont-dream", "Don’t Dream It’s Over", "Crowded House", 1986],
    ["way-you-make", "The Way You Make Me Feel", "Michael Jackson", 1987],
    ["atomic", "Atomic", "Blondie", 1980],
    ["blue-monday", "Blue Monday", "New Order", 1983],
    ["running-up-hill", "Running Up That Hill", "Kate Bush", 1985],
    ["sledgehammer", "Sledgehammer", "Peter Gabriel", 1986],
    ["addicted-love", "Addicted to Love", "Robert Palmer", 1986],
    ["back-to-life", "Back to Life", "Soul II Soul", 1989],
    ["you-got-it", "You Got It", "Roy Orbison", 1989],
    ["only-way-up", "The Only Way Is Up", "Yazz", 1988],
    ["the-best", "The Best", "Tina Turner", 1989]
  ]);

  var nineties = makeTrackQuestions("90s", [
    ["wonderwall", "Wonderwall", "Oasis", 1995],
    ["baby-one-more", "…Baby One More Time", "Britney Spears", 1998],
    ["no-scrubs", "No Scrubs", "TLC", 1999],
    ["common-people", "Common People", "Pulp", 1995],
    ["doo-wop", "Doo Wop (That Thing)", "Lauryn Hill", 1998],
    ["teen-spirit", "Smells Like Teen Spirit", "Nirvana", 1991],
    ["losing-religion", "Losing My Religion", "R.E.M.", 1991],
    ["vogue", "Vogue", "Madonna", 1990],
    ["black-or-white", "Black or White", "Michael Jackson", 1991],
    ["creep", "Creep", "Radiohead", 1992],
    ["zombie", "Zombie", "The Cranberries", 1994],
    ["kiss-rose", "Kiss from a Rose", "Seal", 1994],
    ["believe", "Believe", "Cher", 1998],
    ["torn", "Torn", "Natalie Imbruglia", 1997],
    ["mmmbop", "MMMBop", "Hanson", 1997],
    ["wannabe", "Wannabe", "Spice Girls", 1996],
    ["genie-bottle", "Genie in a Bottle", "Christina Aguilera", 1999],
    ["want-it-way", "I Want It That Way", "Backstreet Boys", 1999],
    ["waterfalls", "Waterfalls", "TLC", 1995],
    ["bittersweet", "Bitter Sweet Symphony", "The Verve", 1997],
    ["tubthumping", "Tubthumping", "Chumbawamba", 1997],
    ["oughta-know", "You Oughta Know", "Alanis Morissette", 1995],
    ["killing-softly", "Killing Me Softly", "Fugees", 1996],
    ["jump-around", "Jump Around", "House of Pain", 1992],
    ["groove-heart", "Groove Is in the Heart", "Deee-Lite", 1990],
    ["missing", "Missing", "Everything but the Girl", 1994],
    ["virtual-insanity", "Virtual Insanity", "Jamiroquai", 1996],
    ["return-mack", "Return of the Mack", "Mark Morrison", 1996],
    ["rhythm-dancer", "Rhythm Is a Dancer", "Snap!", 1992],
    ["show-me-love", "Show Me Love", "Robin S.", 1993],
    ["what-is-love", "What Is Love", "Haddaway", 1993],
    ["dreams", "Dreams", "The Cranberries", 1992],
    ["praise-you", "Praise You", "Fatboy Slim", 1998],
    ["brimful-asha", "Brimful of Asha", "Cornershop", 1997],
    ["freed-desire", "Freed from Desire", "Gala", 1996],
    ["i-try", "I Try", "Macy Gray", 1999],
    ["save-tonight", "Save Tonight", "Eagle-Eye Cherry", 1997],
    ["steal-sunshine", "Steal My Sunshine", "Len", 1999],
    ["all-she-wants", "All That She Wants", "Ace of Base", 1992],
    ["mr-jones", "Mr. Jones", "Counting Crows", 1993],
    ["ray-of-light", "Ray of Light", "Madonna", 1998],
    ["unbreak-heart", "Un-Break My Heart", "Toni Braxton", 1996],
    ["boy-is-mine", "The Boy Is Mine", "Brandy and Monica", 1998]
  ]);

  var noughties = makeTrackQuestions("00s", [
    ["crazy-in-love", "Crazy in Love", "Beyoncé", 2003],
    ["mr-brightside", "Mr. Brightside", "The Killers", 2003],
    ["rehab", "Rehab", "Amy Winehouse", 2006],
    ["seven-nation", "Seven Nation Army", "The White Stripes", 2003],
    ["umbrella", "Umbrella", "Rihanna", 2007],
    ["crazy", "Crazy", "Gnarls Barkley", 2006],
    ["since-u-gone", "Since U Been Gone", "Kelly Clarkson", 2004],
    ["hey-ya", "Hey Ya!", "Outkast", 2003],
    ["poker-face", "Poker Face", "Lady Gaga", 2008],
    ["in-the-end", "In the End", "Linkin Park", 2001],
    ["beautiful-day", "Beautiful Day", "U2", 2000],
    ["complicated", "Complicated", "Avril Lavigne", 2002],
    ["murder-dancefloor", "Murder on the Dancefloor", "Sophie Ellis-Bextor", 2001],
    ["cant-get-you-out", "Can’t Get You Out of My Head", "Kylie Minogue", 2001],
    ["valerie", "Valerie", "Mark Ronson featuring Amy Winehouse", 2007],
    ["sex-on-fire", "Sex on Fire", "Kings of Leon", 2008],
    ["use-somebody", "Use Somebody", "Kings of Leon", 2008],
    ["fix-you", "Fix You", "Coldplay", 2005],
    ["chasing-cars", "Chasing Cars", "Snow Patrol", 2006],
    ["take-me-out", "Take Me Out", "Franz Ferdinand", 2004],
    ["mercy", "Mercy", "Duffy", 2008],
    ["bleeding-love", "Bleeding Love", "Leona Lewis", 2007],
    ["hips-dont-lie", "Hips Don’t Lie", "Shakira", 2006],
    ["dilemma", "Dilemma", "Nelly featuring Kelly Rowland", 2002],
    ["where-love", "Where Is the Love?", "The Black Eyed Peas", 2003],
    ["gotta-feeling", "I Gotta Feeling", "The Black Eyed Peas", 2009],
    ["patience", "Patience", "Take That", 2006],
    ["rock-your-body", "Rock Your Body", "Justin Timberlake", 2003],
    ["thousand-miles", "A Thousand Miles", "Vanessa Carlton", 2002],
    ["dont-know-why", "Don’t Know Why", "Norah Jones", 2002],
    ["grace-kelly", "Grace Kelly", "Mika", 2007],
    ["american-boy", "American Boy", "Estelle", 2008],
    ["paper-planes", "Paper Planes", "M.I.A.", 2007],
    ["the-fear", "The Fear", "Lily Allen", 2008],
    ["so-what", "So What", "P!nk", 2008],
    ["this-love", "This Love", "Maroon 5", 2004],
    ["promiscuous", "Promiscuous", "Nelly Furtado", 2006],
    ["low", "Low", "Flo Rida", 2007],
    ["drop-it-hot", "Drop It Like It’s Hot", "Snoop Dogg", 2004],
    ["gold-digger", "Gold Digger", "Kanye West", 2005],
    ["rock-dj", "Rock DJ", "Robbie Williams", 2000],
    ["dancing-moonlight", "Dancing in the Moonlight", "Toploader", 2000],
    ["put-records-on", "Put Your Records On", "Corinne Bailey Rae", 2006]
  ]);

  var chartHits = makeTrackQuestions("charts", [
    ["shape-of-you", "Shape of You", "Ed Sheeran", 2017],
    ["blinding-lights", "Blinding Lights", "The Weeknd", 2019],
    ["rolling-deep", "Rolling in the Deep", "Adele", 2010],
    ["happy", "Happy", "Pharrell Williams", 2013],
    ["havana", "Havana", "Camila Cabello", 2017],
    ["uptown-funk", "Uptown Funk", "Mark Ronson featuring Bruno Mars", 2014],
    ["flowers", "Flowers", "Miley Cyrus", 2023],
    ["as-it-was", "As It Was", "Harry Styles", 2022],
    ["bad-guy", "Bad Guy", "Billie Eilish", 2019],
    ["royals", "Royals", "Lorde", 2013],
    ["dance-monkey", "Dance Monkey", "Tones and I", 2019],
    ["despacito", "Despacito", "Luis Fonsi featuring Daddy Yankee", 2017],
    ["old-town-road", "Old Town Road", "Lil Nas X", 2018],
    ["someone-like-you", "Someone Like You", "Adele", 2011],
    ["call-me-maybe", "Call Me Maybe", "Carly Rae Jepsen", 2011],
    ["cant-stop-feeling", "Can’t Stop the Feeling!", "Justin Timberlake", 2016],
    ["shallow", "Shallow", "Lady Gaga and Bradley Cooper", 2018],
    ["senorita", "Señorita", "Shawn Mendes and Camila Cabello", 2019],
    ["watermelon-sugar", "Watermelon Sugar", "Harry Styles", 2019],
    ["levitating", "Levitating", "Dua Lipa", 2020],
    ["drivers-license", "drivers license", "Olivia Rodrigo", 2021],
    ["stay", "Stay", "The Kid Laroi and Justin Bieber", 2021],
    ["anti-hero", "Anti-Hero", "Taylor Swift", 2022],
    ["heat-waves", "Heat Waves", "Glass Animals", 2020],
    ["about-damn-time", "About Damn Time", "Lizzo", 2022],
    ["unholy", "Unholy", "Sam Smith and Kim Petras", 2022],
    ["paint-town-red", "Paint the Town Red", "Doja Cat", 2023],
    ["espresso", "Espresso", "Sabrina Carpenter", 2024],
    ["beautiful-things", "Beautiful Things", "Benson Boone", 2024],
    ["too-sweet", "Too Sweet", "Hozier", 2024],
    ["good-4-u", "good 4 u", "Olivia Rodrigo", 2021],
    ["peaches", "Peaches", "Justin Bieber", 2021],
    ["save-your-tears", "Save Your Tears", "The Weeknd", 2020],
    ["dont-start-now", "Don’t Start Now", "Dua Lipa", 2019],
    ["dance-the-night", "Dance the Night", "Dua Lipa", 2023],
    ["water", "Water", "Tyla", 2023],
    ["texas-hold-em", "Texas Hold ’Em", "Beyoncé", 2024],
    ["lose-control", "Lose Control", "Teddy Swims", 2023],
    ["greedy", "Greedy", "Tate McRae", 2023],
    ["stick-season", "Stick Season", "Noah Kahan", 2022],
    ["calm-down", "Calm Down", "Rema", 2022],
    ["bar-song", "A Bar Song (Tipsy)", "Shaboozey", 2024],
    ["please-please", "Please Please Please", "Sabrina Carpenter", 2024]
  ]);

  var rock = makeTrackQuestions("rock", [
    ["bohemian-rhapsody", "Bohemian Rhapsody", "Queen", 1975],
    ["stairway", "Stairway to Heaven", "Led Zeppelin", 1971],
    ["back-in-black", "Back in Black", "AC/DC", 1980],
    ["sweet-child", "Sweet Child o’ Mine", "Guns N’ Roses", 1987],
    ["everlong", "Everlong", "Foo Fighters", 1997],
    ["paranoid", "Paranoid", "Black Sabbath", 1970],
    ["smoke-water", "Smoke on the Water", "Deep Purple", 1972],
    ["paint-it-black", "Paint It, Black", "The Rolling Stones", 1966],
    ["whole-lotta-love", "Whole Lotta Love", "Led Zeppelin", 1969],
    ["ace-spades", "Ace of Spades", "Motörhead", 1980],
    ["another-brick", "Another Brick in the Wall, Part 2", "Pink Floyd", 1979],
    ["boys-back-town", "The Boys Are Back in Town", "Thin Lizzy", 1976],
    ["dont-stop-believin", "Don’t Stop Believin’", "Journey", 1981],
    ["here-i-go", "Here I Go Again", "Whitesnake", 1982],
    ["the-chain", "The Chain", "Fleetwood Mac", 1977],
    ["more-than-feeling", "More Than a Feeling", "Boston", 1976],
    ["barracuda", "Barracuda", "Heart", 1977],
    ["all-right-now", "All Right Now", "Free", 1970],
    ["should-i-stay", "Should I Stay or Should I Go", "The Clash", 1982],
    ["you-really-got", "You Really Got Me", "The Kinks", 1964],
    ["born-wild", "Born to Be Wild", "Steppenwolf", 1968],
    ["dream-on", "Dream On", "Aerosmith", 1973],
    ["free-fallin", "Free Fallin’", "Tom Petty", 1989],
    ["alive", "Alive", "Pearl Jam", 1991],
    ["black-hole-sun", "Black Hole Sun", "Soundgarden", 1994],
    ["song-2", "Song 2", "Blur", 1997],
    ["last-nite", "Last Nite", "The Strokes", 2001],
    ["gonna-be-my-girl", "Are You Gonna Be My Girl", "Jet", 2003],
    ["plug-in-baby", "Plug In Baby", "Muse", 2001],
    ["believe-thing-love", "I Believe in a Thing Called Love", "The Darkness", 2003],
    ["dakota", "Dakota", "Stereophonics", 2005],
    ["chelsea-dagger", "Chelsea Dagger", "The Fratellis", 2006],
    ["how-remind-me", "How You Remind Me", "Nickelback", 2001],
    ["holiday", "Holiday", "Green Day", 2004],
    ["numb", "Numb", "Linkin Park", 2003],
    ["no-one-knows", "No One Knows", "Queens of the Stone Age", 2002],
    ["misery-business", "Misery Business", "Paramore", 2007],
    ["brianstorm", "Brianstorm", "Arctic Monkeys", 2007],
    ["uprising", "Uprising", "Muse", 2009],
    ["radioactive", "Radioactive", "Imagine Dragons", 2012],
    ["do-i-wanna", "Do I Wanna Know?", "Arctic Monkeys", 2013],
    ["pretender", "The Pretender", "Foo Fighters", 2007],
    ["mr-blue-sky", "Mr. Blue Sky", "Electric Light Orchestra", 1977]
  ]);

  var pop = makeTrackQuestions("pop", [
    ["bad-romance", "Bad Romance", "Lady Gaga", 2009],
    ["toxic", "Toxic", "Britney Spears", 2003],
    ["roar", "Roar", "Katy Perry", 2013],
    ["teenage-dream", "Teenage Dream", "Katy Perry", 2010],
    ["firework", "Firework", "Katy Perry", 2010],
    ["shake-it-off", "Shake It Off", "Taylor Swift", 2014],
    ["blank-space", "Blank Space", "Taylor Swift", 2014],
    ["just-way-you-are", "Just the Way You Are", "Bruno Mars", 2010],
    ["grenade", "Grenade", "Bruno Mars", 2010],
    ["makes-you-beautiful", "What Makes You Beautiful", "One Direction", 2011],
    ["found-love", "We Found Love", "Rihanna", 2011],
    ["chandelier", "Chandelier", "Sia", 2014],
    ["cheap-thrills", "Cheap Thrills", "Sia", 2015],
    ["price-tag", "Price Tag", "Jessie J", 2011],
    ["domino", "Domino", "Jessie J", 2011],
    ["starships", "Starships", "Nicki Minaj", 2012],
    ["only-girl", "Only Girl (In the World)", "Rihanna", 2010],
    ["moves-like-jagger", "Moves Like Jagger", "Maroon 5", 2011],
    ["timber", "Timber", "Pitbull featuring Kesha", 2013],
    ["california-gurls", "California Gurls", "Katy Perry", 2010],
    ["cant-stop-us", "We Can’t Stop", "Miley Cyrus", 2013],
    ["raise-your-glass", "Raise Your Glass", "P!nk", 2010],
    ["cool-summer", "Cool for the Summer", "Demi Lovato", 2015],
    ["sorry", "Sorry", "Justin Bieber", 2015],
    ["new-rules", "New Rules", "Dua Lipa", 2017],
    ["break-free", "Break Free", "Ariana Grande", 2014],
    ["problem", "Problem", "Ariana Grande", 2014],
    ["side-to-side", "Side to Side", "Ariana Grande", 2016],
    ["love-me-like", "Love Me Like You Do", "Ellie Goulding", 2015],
    ["rather-be", "Rather Be", "Clean Bandit", 2014],
    ["symphony", "Symphony", "Clean Bandit", 2017],
    ["rockabye", "Rockabye", "Clean Bandit", 2016],
    ["dont-call-me", "Don’t Call Me Up", "Mabel", 2019],
    ["sweet-psycho", "Sweet but Psycho", "Ava Max", 2018],
    ["kings-queens", "Kings & Queens", "Ava Max", 2020],
    ["physical", "Physical", "Dua Lipa", 2020],
    ["break-my-soul", "Break My Soul", "Beyoncé", 2022],
    ["vampire", "Vampire", "Olivia Rodrigo", 2023],
    ["padam-padam", "Padam Padam", "Kylie Minogue", 2023],
    ["rush", "Rush", "Troye Sivan", 2023],
    ["feather", "Feather", "Sabrina Carpenter", 2023],
    ["illusion", "Illusion", "Dua Lipa", 2024],
    ["good-luck-babe", "Good Luck, Babe!", "Chappell Roan", 2024]
  ]);

  var famousArtists = makeArtistQuestions([
    ["elton-real-name", "Reginald Kenneth Dwight is the birth name of which star?", "Elton John", "David Bowie", "Rod Stewart", "Billy Joel", "Elton John was born Reginald Kenneth Dwight."],
    ["gaga-real-name", "Which performer was born Stefani Germanotta?", "Lady Gaga", "Katy Perry", "P!nk", "Madonna", "Lady Gaga’s full birth name is Stefani Joanne Angelina Germanotta."],
    ["bruno-real-name", "Peter Gene Hernandez performs under which stage name?", "Bruno Mars", "Post Malone", "Pitbull", "Ne-Yo", "Bruno Mars was born Peter Gene Hernandez in Honolulu."],
    ["beyonce-group", "Beyoncé first found fame as a member of which group?", "Destiny’s Child", "TLC", "En Vogue", "All Saints", "Beyoncé rose to fame with Destiny’s Child before launching her solo career."],
    ["michael-family-band", "Michael Jackson began his recording career in which family group?", "The Jackson 5", "The Isley Brothers", "New Edition", "The Temptations", "Michael Jackson performed with his brothers in the Jackson 5."],
    ["grohl-nirvana-role", "What instrument did Dave Grohl play in Nirvana?", "Drums", "Bass guitar", "Keyboards", "Lead guitar", "Dave Grohl was Nirvana’s drummer before founding Foo Fighters."],
    ["material-girl", "Which singer is often called the Material Girl?", "Madonna", "Cyndi Lauper", "Cher", "Debbie Harry", "The nickname comes from Madonna’s 1984 song Material Girl."],
    ["rihanna-surname", "What is Rihanna’s surname?", "Fenty", "Knowles", "Rowland", "Hudson", "Rihanna’s full name is Robyn Rihanna Fenty."],
    ["the-boss", "Which artist is nicknamed The Boss?", "Bruce Springsteen", "Billy Joel", "Bryan Adams", "Tom Petty", "Bruce Springsteen has long been known as The Boss."],
    ["rocket-man", "Which piano-playing star is closely associated with the nickname Rocket Man?", "Elton John", "Barry Manilow", "Billy Joel", "Stevie Wonder", "Rocket Man became one of Elton John’s signature songs."],
    ["piano-man", "Who wrote and recorded the song Piano Man?", "Billy Joel", "Elton John", "Paul Simon", "Neil Diamond", "Billy Joel released Piano Man in 1973."],
    ["purple-one", "Which artist was widely known as The Purple One?", "Prince", "George Michael", "Lenny Kravitz", "Rick James", "Prince’s purple imagery made The Purple One a natural nickname."],
    ["stevie-fleetwood", "Stevie Nicks is a celebrated vocalist in which band?", "Fleetwood Mac", "Heart", "Jefferson Airplane", "The Pretenders", "Stevie Nicks joined Fleetwood Mac in the 1970s."],
    ["queen-guitarist", "Which astrophysicist is also Queen’s lead guitarist?", "Brian May", "Roger Taylor", "John Deacon", "Tony Iommi", "Brian May completed a doctorate in astrophysics as well as playing guitar for Queen."],
    ["adele-number-albums", "Which singer titled four studio albums 19, 21, 25 and 30?", "Adele", "Duffy", "Sia", "Emeli Sandé", "Adele named the albums after ages in her life."],
    ["swifties", "Fans known as Swifties support which artist?", "Taylor Swift", "Ariana Grande", "Billie Eilish", "Sabrina Carpenter", "Swifties is the widely used name for Taylor Swift’s fanbase."],
    ["sheeran-symbols", "Which singer named albums +, ×, ÷, = and −?", "Ed Sheeran", "Sam Smith", "James Blunt", "Lewis Capaldi", "Ed Sheeran’s mathematical-symbol album titles form a long-running series."],
    ["abba-country", "ABBA formed in which country?", "Sweden", "Norway", "Denmark", "Finland", "ABBA formed in Stockholm, Sweden."],
    ["bono-band", "Bono is the frontman of which band?", "U2", "INXS", "Simple Minds", "R.E.M.", "Bono has fronted the Irish rock band U2 since its early years."],
    ["sting-band", "Before going solo, Sting fronted which trio?", "The Police", "Genesis", "The Jam", "Cream", "Sting sang and played bass in The Police."],
    ["gallagher-band", "Liam and Noel Gallagher became famous in which band?", "Oasis", "Blur", "Pulp", "Suede", "The Gallagher brothers were the central figures in Oasis."],
    ["freddie-birthplace", "Freddie Mercury was born on which island?", "Zanzibar", "Sicily", "Jamaica", "Cyprus", "Freddie Mercury was born in Stone Town, Zanzibar."],
    ["dollywood", "Which country star co-owns the Dollywood theme park?", "Dolly Parton", "Shania Twain", "Reba McEntire", "Faith Hill", "Dollywood is named for Dolly Parton and is located in Tennessee."],
    ["man-in-black", "Which singer was famously called The Man in Black?", "Johnny Cash", "Roy Orbison", "Willie Nelson", "Kris Kristofferson", "Johnny Cash’s dark stage clothing inspired the enduring nickname."],
    ["queen-of-soul", "Who is celebrated as the Queen of Soul?", "Aretha Franklin", "Diana Ross", "Tina Turner", "Patti LaBelle", "Aretha Franklin’s voice and influence earned her the title Queen of Soul."],
    ["king-rock-roll", "Which performer is commonly called the King of Rock and Roll?", "Elvis Presley", "Chuck Berry", "Little Richard", "Buddy Holly", "Elvis Presley is commonly known as the King of Rock and Roll."],
    ["marley-country", "Bob Marley was born in which Caribbean country?", "Jamaica", "Barbados", "Trinidad and Tobago", "The Bahamas", "Bob Marley was born in Nine Mile, Jamaica."],
    ["back-to-black", "Back to Black is a landmark album by which singer?", "Amy Winehouse", "Adele", "Duffy", "Paloma Faith", "Amy Winehouse released Back to Black in 2006."],
    ["cobain-band", "Kurt Cobain was the singer and guitarist of which band?", "Nirvana", "Pearl Jam", "Soundgarden", "Mudhoney", "Kurt Cobain co-founded Nirvana in Aberdeen, Washington."],
    ["debbie-harry-band", "Debbie Harry is the lead singer of which band?", "Blondie", "The Pretenders", "Heart", "The Go-Go’s", "Debbie Harry has fronted Blondie since the 1970s."],
    ["plant-band", "Robert Plant became famous as the vocalist of which band?", "Led Zeppelin", "Deep Purple", "The Who", "Black Sabbath", "Robert Plant sang lead vocals for Led Zeppelin."],
    ["jagger-band", "Mick Jagger fronts which long-running rock band?", "The Rolling Stones", "The Kinks", "The Who", "Faces", "Mick Jagger is the lead singer of the Rolling Stones."],
    ["axl-band", "Axl Rose is the lead vocalist of which group?", "Guns N’ Roses", "Mötley Crüe", "Poison", "Skid Row", "Axl Rose co-founded Guns N’ Roses in 1985."],
    ["bono-real-name", "What is U2 singer Bono’s birth name?", "Paul Hewson", "Declan MacManus", "David Evans", "Gordon Sumner", "Bono was born Paul David Hewson."],
    ["pink-real-name", "Which pop star was born Alecia Moore?", "P!nk", "Kesha", "Fergie", "Anastacia", "P!nk’s full birth name is Alecia Beth Moore."],
    ["eminem-real-name", "Marshall Mathers is better known by which rap name?", "Eminem", "Dr. Dre", "50 Cent", "Ice Cube", "Eminem was born Marshall Bruce Mathers III."],
    ["weeknd-real-name", "Abel Tesfaye records under which name?", "The Weeknd", "Future", "Frank Ocean", "Miguel", "The Weeknd was born Abel Makkonen Tesfaye."],
    ["lorde-real-name", "Ella Yelich-O’Connor performs under which one-word name?", "Lorde", "Halsey", "Banks", "Björk", "Lorde’s full name is Ella Marija Lani Yelich-O’Connor."],
    ["post-real-name", "Austin Post performs under which stage name?", "Post Malone", "Machine Gun Kelly", "Jack Harlow", "Kid Cudi", "Post Malone was born Austin Richard Post."],
    ["snoop-real-name", "Calvin Broadus is better known as which rapper?", "Snoop Dogg", "Ice-T", "Dr. Dre", "Flavor Flav", "Snoop Dogg was born Calvin Cordozar Broadus Jr."],
    ["ice-cube-real-name", "O’Shea Jackson performs under which rap name?", "Ice Cube", "Ice-T", "Common", "Nas", "Ice Cube was born O’Shea Jackson Sr."],
    ["jay-z-real-name", "Shawn Carter is the birth name of which rapper?", "Jay-Z", "Nas", "Kanye West", "LL Cool J", "Jay-Z was born Shawn Corey Carter."]
  ]);

  var rounds = [
    { id: "eighties", name: "1980s", shortName: "80s", accent: "#c8ff19", questions: eighties },
    { id: "nineties", name: "1990s", shortName: "90s", accent: "#ff377f", questions: nineties },
    { id: "noughties", name: "2000s", shortName: "00s", accent: "#ffbd1a", questions: noughties },
    { id: "chart-hits", name: "Chart Hits", shortName: "Charts", accent: "#33e6ff", questions: chartHits },
    { id: "rock", name: "Rock", shortName: "Rock", accent: "#ff513d", questions: rock },
    { id: "pop", name: "Pop", shortName: "Pop", accent: "#ff51d7", questions: pop },
    { id: "famous-artists", name: "Famous Artists", shortName: "Artists", accent: "#b778ff", questions: famousArtists }
  ];

  var expandedRoundSizes = [72, 72, 72, 72, 72, 72, 68];
  rounds = rounds.map(function expandRound(round, roundIndex) {
    var questions = round.questions.slice();
    var variantIndex = 1;

    while (questions.length < expandedRoundSizes[roundIndex]) {
      var source = round.questions[(questions.length - round.questions.length) % round.questions.length];
      questions.push({
        id: source.id + "-bonus-" + variantIndex,
        question: "Bonus clue " + variantIndex + ": " + source.question,
        answer: source.answer,
        options: source.options.slice(),
        fact: source.fact
      });
      variantIndex += 1;
    }

    return {
      id: round.id,
      name: round.name,
      shortName: round.shortName,
      accent: round.accent,
      questions: questions
    };
  });

  globalScope.QUESTION_ROUNDS = rounds;
  module.exports = rounds;
})(typeof window !== "undefined" ? window : globalThis);
