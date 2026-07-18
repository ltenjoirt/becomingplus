// Bible Trivia question bank — used by the Bible Trivia mini-game (components/TriviaGameScreen.tsx).
// Difficulty tiers: easy = famous characters/well-known stories, medium = miracles/parables/
// kings/prophets/apostles, hard = lesser-known people/locations/OT & NT details.

export type TriviaDifficulty = "easy" | "medium" | "hard";

export type TriviaQuestion = {
  id:           string;
  difficulty:   TriviaDifficulty;
  question:     string;
  options:      [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation:  string;
};

const EASY: TriviaQuestion[] = [
  { id: "e01", difficulty: "easy", question: "Who built the ark?", options: ["Moses", "Noah", "Abraham", "David"], correctIndex: 1, explanation: "Noah built the ark after God instructed him to prepare for the flood (Genesis 6)." },
  { id: "e02", difficulty: "easy", question: "Who was swallowed by a great fish?", options: ["Jonah", "Elijah", "Peter", "Daniel"], correctIndex: 0, explanation: "Jonah was swallowed by a great fish after fleeing from God's call to go to Nineveh (Jonah 1)." },
  { id: "e03", difficulty: "easy", question: "Who led the Israelites out of Egypt?", options: ["Joshua", "Aaron", "Moses", "Samuel"], correctIndex: 2, explanation: "Moses led the Israelites out of slavery in Egypt after the ten plagues (Exodus 12-14)." },
  { id: "e04", difficulty: "easy", question: "Who was the first man God created?", options: ["Adam", "Cain", "Abel", "Seth"], correctIndex: 0, explanation: "Adam was the first man, formed by God from the dust of the ground (Genesis 2:7)." },
  { id: "e05", difficulty: "easy", question: "Who was the first woman?", options: ["Sarah", "Eve", "Rebekah", "Rachel"], correctIndex: 1, explanation: "Eve was the first woman, formed by God from Adam's rib (Genesis 2:22)." },
  { id: "e06", difficulty: "easy", question: "Who defeated the giant Goliath?", options: ["Saul", "Samson", "David", "Jonathan"], correctIndex: 2, explanation: "David, a young shepherd, defeated Goliath with a sling and a stone (1 Samuel 17)." },
  { id: "e07", difficulty: "easy", question: "How many days did God take to create the world?", options: ["Five", "Six", "Seven", "Ten"], correctIndex: 1, explanation: "God created the world in six days and rested on the seventh (Genesis 1-2)." },
  { id: "e08", difficulty: "easy", question: "Who betrayed Jesus for thirty pieces of silver?", options: ["Thomas", "Judas Iscariot", "Peter", "Pilate"], correctIndex: 1, explanation: "Judas Iscariot betrayed Jesus to the religious leaders for thirty pieces of silver (Matthew 26:15)." },
  { id: "e09", difficulty: "easy", question: "What did God create on the first day?", options: ["Animals", "Light", "The sun", "Plants"], correctIndex: 1, explanation: "On the first day, God said 'Let there be light,' separating light from darkness (Genesis 1:3)." },
  { id: "e10", difficulty: "easy", question: "Who was thrown into a den of lions?", options: ["Daniel", "David", "Elijah", "Joseph"], correctIndex: 0, explanation: "Daniel was thrown into the lions' den for praying to God despite the king's decree (Daniel 6)." },
  { id: "e11", difficulty: "easy", question: "What is the first book of the Bible?", options: ["Exodus", "Genesis", "Psalms", "Matthew"], correctIndex: 1, explanation: "Genesis is the first book of the Bible, meaning 'beginning.'" },
  { id: "e12", difficulty: "easy", question: "What is the last book of the Bible?", options: ["Revelation", "Malachi", "Jude", "Acts"], correctIndex: 0, explanation: "Revelation, written by John, is the final book of the New Testament." },
  { id: "e13", difficulty: "easy", question: "Who was Jesus' mother?", options: ["Martha", "Elizabeth", "Mary", "Anna"], correctIndex: 2, explanation: "Mary was chosen to be the mother of Jesus (Luke 1:26-38)." },
  { id: "e14", difficulty: "easy", question: "In what town was Jesus born?", options: ["Nazareth", "Jerusalem", "Bethlehem", "Capernaum"], correctIndex: 2, explanation: "Jesus was born in Bethlehem, fulfilling the prophecy in Micah 5:2." },
  { id: "e15", difficulty: "easy", question: "Who denied knowing Jesus three times?", options: ["Peter", "John", "Andrew", "Thomas"], correctIndex: 0, explanation: "Peter denied Jesus three times before the rooster crowed, just as Jesus foretold (Luke 22:34, 54-62)." },
  { id: "e16", difficulty: "easy", question: "How many disciples did Jesus choose as apostles?", options: ["Seven", "Ten", "Twelve", "Fourteen"], correctIndex: 2, explanation: "Jesus chose twelve apostles to follow and be trained by Him (Luke 6:13)." },
  { id: "e17", difficulty: "easy", question: "Who was turned into a pillar of salt?", options: ["Lot's wife", "Sarah", "Rahab", "Naomi"], correctIndex: 0, explanation: "Lot's wife looked back at Sodom against God's instruction and became a pillar of salt (Genesis 19:26)." },
  { id: "e18", difficulty: "easy", question: "What did God send to destroy the earth in Noah's time?", options: ["Fire", "A flood", "An earthquake", "A famine"], correctIndex: 1, explanation: "God sent a great flood to cleanse the earth, sparing only Noah's family and the animals on the ark (Genesis 7)." },
  { id: "e19", difficulty: "easy", question: "How many days and nights did it rain during the flood?", options: ["Twenty", "Thirty", "Forty", "Fifty"], correctIndex: 2, explanation: "It rained for forty days and forty nights during the great flood (Genesis 7:12)." },
  { id: "e20", difficulty: "easy", question: "Who was sold into slavery by his own brothers?", options: ["Benjamin", "Joseph", "Reuben", "Judah"], correctIndex: 1, explanation: "Joseph's jealous brothers sold him into slavery in Egypt (Genesis 37)." },
  { id: "e21", difficulty: "easy", question: "What was special about the coat Joseph's father gave him?", options: ["It was made of gold thread", "It had many colors", "It was a priest's robe", "It was made of animal skins"], correctIndex: 1, explanation: "Jacob gave Joseph a richly ornamented coat of many colors, which stirred his brothers' jealousy (Genesis 37:3)." },
  { id: "e22", difficulty: "easy", question: "Who was the strong man whose power was tied to his uncut hair?", options: ["Goliath", "Samson", "Boaz", "Ehud"], correctIndex: 1, explanation: "Samson's strength came from his Nazirite vow, symbolized by his uncut hair (Judges 16)." },
  { id: "e23", difficulty: "easy", question: "Who cut Samson's hair, robbing him of his strength?", options: ["Delilah", "Naomi", "Rahab", "Jael"], correctIndex: 0, explanation: "Delilah had Samson's hair cut while he slept, betraying him to the Philistines (Judges 16:19)." },
  { id: "e24", difficulty: "easy", question: "What sea did Moses part so the Israelites could cross?", options: ["The Dead Sea", "The Red Sea", "The Sea of Galilee", "The Mediterranean Sea"], correctIndex: 1, explanation: "God parted the Red Sea, allowing the Israelites to cross on dry ground (Exodus 14)." },
  { id: "e25", difficulty: "easy", question: "On what mountain did Moses receive the Ten Commandments?", options: ["Mount Carmel", "Mount Sinai", "Mount Ararat", "Mount Nebo"], correctIndex: 1, explanation: "God gave Moses the Ten Commandments on Mount Sinai (Exodus 19-20)." },
  { id: "e26", difficulty: "easy", question: "How many commandments did God give Moses?", options: ["Seven", "Ten", "Twelve", "Fifteen"], correctIndex: 1, explanation: "God gave Moses the Ten Commandments as the foundation of His law (Exodus 20)." },
  { id: "e27", difficulty: "easy", question: "Who was the mother of John the Baptist?", options: ["Elizabeth", "Anna", "Martha", "Joanna"], correctIndex: 0, explanation: "Elizabeth, Mary's relative, gave birth to John the Baptist in her old age (Luke 1)." },
  { id: "e28", difficulty: "easy", question: "What did Jesus turn water into at a wedding in Cana?", options: ["Oil", "Bread", "Wine", "Milk"], correctIndex: 2, explanation: "Jesus performed His first recorded miracle, turning water into wine at a wedding in Cana (John 2)." },
  { id: "e29", difficulty: "easy", question: "How many days was Jesus in the tomb before rising?", options: ["One", "Two", "Three", "Seven"], correctIndex: 2, explanation: "Jesus rose from the dead on the third day, just as He had foretold (Luke 24:7)." },
  { id: "e30", difficulty: "easy", question: "Which disciple doubted Jesus' resurrection until he saw the wounds?", options: ["Thomas", "James", "Philip", "Bartholomew"], correctIndex: 0, explanation: "Thomas doubted until he saw and touched Jesus' wounds, earning the nickname 'Doubting Thomas' (John 20:24-29)." },
  { id: "e31", difficulty: "easy", question: "What was the name of the garden where Adam and Eve lived?", options: ["Gethsemane", "The Garden of Eden", "Paradise Valley", "The Garden of Life"], correctIndex: 1, explanation: "God placed Adam and Eve in the Garden of Eden (Genesis 2:8)." },
  { id: "e32", difficulty: "easy", question: "Who did Cain kill out of jealousy?", options: ["Seth", "Abel", "Enoch", "Noah"], correctIndex: 1, explanation: "Cain killed his brother Abel after God favored Abel's offering (Genesis 4)." },
  { id: "e33", difficulty: "easy", question: "What did God use to create Eve?", options: ["Dust from the ground", "One of Adam's ribs", "Clay", "A rib from an animal"], correctIndex: 1, explanation: "God formed Eve from one of Adam's ribs while he slept (Genesis 2:21-22)." },
  { id: "e34", difficulty: "easy", question: "Which king asked God for wisdom instead of riches?", options: ["David", "Saul", "Solomon", "Hezekiah"], correctIndex: 2, explanation: "Solomon asked God for wisdom to govern well, and God granted it along with wealth and honor (1 Kings 3)." },
  { id: "e35", difficulty: "easy", question: "Who was the giant defeated by a young shepherd with a sling?", options: ["Og", "Goliath", "Rephaim", "Anak"], correctIndex: 1, explanation: "Goliath, a Philistine giant, was defeated by young David using only a sling and a stone (1 Samuel 17)." },
];

const MEDIUM: TriviaQuestion[] = [
  { id: "m01", difficulty: "medium", question: "In the parable of the prodigal son, how did the father respond when his son returned?", options: ["He turned him away", "He celebrated with a robe, ring, and feast", "He made him a servant", "He sent him back out"], correctIndex: 1, explanation: "The father ran to his son, gave him a robe and ring, and celebrated with a feast (Luke 15:22-23)." },
  { id: "m02", difficulty: "medium", question: "How many loaves and fish did Jesus use to feed the 5,000?", options: ["2 loaves, 5 fish", "5 loaves, 2 fish", "7 loaves, 3 fish", "3 loaves, 7 fish"], correctIndex: 1, explanation: "Jesus multiplied five loaves and two fish to feed the crowd of 5,000 (Matthew 14:17-21)." },
  { id: "m03", difficulty: "medium", question: "Which prophet was taken up to heaven in a chariot of fire?", options: ["Elisha", "Isaiah", "Elijah", "Ezekiel"], correctIndex: 2, explanation: "Elijah was taken up to heaven in a whirlwind, with chariots and horses of fire (2 Kings 2:11)." },
  { id: "m04", difficulty: "medium", question: "Who succeeded Elijah as God's prophet?", options: ["Elisha", "Amos", "Jeremiah", "Micah"], correctIndex: 0, explanation: "Elisha received a double portion of Elijah's spirit and continued his prophetic ministry (2 Kings 2)." },
  { id: "m05", difficulty: "medium", question: "Which apostle was a tax collector before following Jesus?", options: ["Matthew", "Andrew", "James", "Philip"], correctIndex: 0, explanation: "Matthew was a tax collector before Jesus called him to become a disciple (Matthew 9:9)." },
  { id: "m06", difficulty: "medium", question: "What miracle did Jesus perform by walking toward His disciples during a storm?", options: ["He calmed the wind instantly", "He walked on the water", "He caused the boat to fly", "He silenced the disciples"], correctIndex: 1, explanation: "Jesus walked on the water toward His disciples' boat during a storm (Matthew 14:25)." },
  { id: "m07", difficulty: "medium", question: "Which ruler had John the Baptist beheaded?", options: ["Pontius Pilate", "Herod Antipas", "Caesar Augustus", "Herod the Great"], correctIndex: 1, explanation: "Herod Antipas had John the Baptist beheaded to honor a rash promise made to his stepdaughter (Matthew 14:1-12)." },
  { id: "m08", difficulty: "medium", question: "In the parable of the Good Samaritan, who passed by the injured man without helping?", options: ["A priest and a Levite", "A tax collector and a Pharisee", "Two shepherds", "A scribe and a merchant"], correctIndex: 0, explanation: "Both a priest and a Levite passed by on the other side before the Samaritan stopped to help (Luke 10:31-32)." },
  { id: "m09", difficulty: "medium", question: "Which prophet challenged 450 prophets of Baal to a contest on Mount Carmel?", options: ["Elisha", "Elijah", "Isaiah", "Amos"], correctIndex: 1, explanation: "Elijah challenged the prophets of Baal, and God sent fire from heaven to prove He alone is God (1 Kings 18)." },
  { id: "m10", difficulty: "medium", question: "Which queen risked her life to save the Jewish people from destruction?", options: ["Esther", "Ruth", "Deborah", "Michal"], correctIndex: 0, explanation: "Queen Esther approached the king uninvited to expose Haman's plot against the Jews (Esther 4-7)." },
  { id: "m11", difficulty: "medium", question: "Which king danced before the Ark of the Covenant as it entered Jerusalem?", options: ["Solomon", "Saul", "David", "Hezekiah"], correctIndex: 2, explanation: "David danced with all his might before the Lord as the Ark was brought into Jerusalem (2 Samuel 6:14)." },
  { id: "m12", difficulty: "medium", question: "Which apostle stepped out of the boat and briefly walked on water toward Jesus?", options: ["Peter", "John", "Andrew", "Thomas"], correctIndex: 0, explanation: "Peter walked on the water toward Jesus but began to sink when he saw the wind and became afraid (Matthew 14:29-30)." },
  { id: "m13", difficulty: "medium", question: "How many years did the Israelites wander in the wilderness?", options: ["Twenty", "Thirty", "Forty", "Fifty"], correctIndex: 2, explanation: "The Israelites wandered the wilderness for forty years because of their unbelief (Numbers 14:33-34)." },
  { id: "m14", difficulty: "medium", question: "Who interpreted Pharaoh's dreams about seven years of plenty and famine?", options: ["Joseph", "Daniel", "Moses", "Aaron"], correctIndex: 0, explanation: "Joseph interpreted Pharaoh's dreams and was placed in charge of preparing Egypt for the famine (Genesis 41)." },
  { id: "m15", difficulty: "medium", question: "Which judge defeated the Midianites with only 300 men?", options: ["Gideon", "Samson", "Ehud", "Jephthah"], correctIndex: 0, explanation: "Gideon defeated the vast Midianite army with just 300 chosen men (Judges 7)." },
  { id: "m16", difficulty: "medium", question: "Who was the first king of Israel?", options: ["David", "Solomon", "Saul", "Samuel"], correctIndex: 2, explanation: "Saul was anointed by Samuel to become Israel's first king (1 Samuel 10)." },
  { id: "m17", difficulty: "medium", question: "Which prophet confronted King David about his sin with Bathsheba?", options: ["Nathan", "Gad", "Samuel", "Elijah"], correctIndex: 0, explanation: "The prophet Nathan confronted David with the parable of the ewe lamb to expose his sin (2 Samuel 12)." },
  { id: "m18", difficulty: "medium", question: "What sign did Gideon ask God for using a wool fleece?", options: ["Fire from the sky", "Dew on the fleece but not the ground, then the reverse", "A voice from a cloud", "Rain for seven days"], correctIndex: 1, explanation: "Gideon twice tested God's will using a fleece of wool, first wet with dew and then dry (Judges 6:36-40)." },
  { id: "m19", difficulty: "medium", question: "Who did Jesus raise from the dead after four days in the tomb?", options: ["Jairus' daughter", "The widow's son", "Lazarus", "Tabitha"], correctIndex: 2, explanation: "Jesus raised His friend Lazarus from the dead four days after he had died (John 11)." },
  { id: "m20", difficulty: "medium", question: "How long had Lazarus been dead when Jesus arrived?", options: ["One day", "Two days", "Four days", "A week"], correctIndex: 2, explanation: "Lazarus had been in the tomb four days by the time Jesus arrived (John 11:17)." },
  { id: "m21", difficulty: "medium", question: "Which disciple was known as 'the one Jesus loved'?", options: ["John", "James", "Andrew", "Bartholomew"], correctIndex: 0, explanation: "John is traditionally identified in his own Gospel as 'the disciple whom Jesus loved.'" },
  { id: "m22", difficulty: "medium", question: "What was the apostle Paul's name before his conversion?", options: ["Silas", "Saul", "Barnabas", "Stephen"], correctIndex: 1, explanation: "Paul was known as Saul of Tarsus before his dramatic conversion (Acts 9)." },
  { id: "m23", difficulty: "medium", question: "On the road to which city was Paul converted?", options: ["Jerusalem", "Antioch", "Damascus", "Ephesus"], correctIndex: 2, explanation: "Paul encountered the risen Jesus in a blinding light on the road to Damascus (Acts 9:1-9)." },
  { id: "m24", difficulty: "medium", question: "Which prophet was mocked by youths for his baldness, leading to a bear attack?", options: ["Elisha", "Elijah", "Jeremiah", "Amos"], correctIndex: 0, explanation: "Elisha was mocked by a group of youths, and two bears mauled them after he called down a curse (2 Kings 2:23-24)." },
  { id: "m25", difficulty: "medium", question: "Which king built the first Temple in Jerusalem?", options: ["David", "Solomon", "Hezekiah", "Josiah"], correctIndex: 1, explanation: "Solomon built the first Temple in Jerusalem, fulfilling a plan David had begun (1 Kings 6)." },
  { id: "m26", difficulty: "medium", question: "According to church tradition, how was Peter crucified?", options: ["He was stoned instead", "Upside down", "He was beheaded", "He was crucified in Rome right-side up"], correctIndex: 1, explanation: "Tradition holds that Peter was crucified upside down, feeling unworthy to die the same way as Jesus." },
  { id: "m27", difficulty: "medium", question: "Which parable describes a shepherd leaving 99 sheep to search for one lost sheep?", options: ["The Lost Sheep", "The Lost Coin", "The Sower", "The Mustard Seed"], correctIndex: 0, explanation: "Jesus told the Parable of the Lost Sheep to show God's care for even one who strays (Luke 15:3-7)." },
  { id: "m28", difficulty: "medium", question: "In the Parable of the Talents, what happened to the servant who buried his talent?", options: ["He was rewarded for caution", "It was taken from him and given to another", "He was forgiven", "He doubled it later"], correctIndex: 1, explanation: "The servant who buried his talent out of fear had it taken away and given to the one who had ten (Matthew 25:24-28)." },
  { id: "m29", difficulty: "medium", question: "Which prophet foretold that the Messiah would be born in Bethlehem?", options: ["Micah", "Isaiah", "Malachi", "Joel"], correctIndex: 0, explanation: "Micah prophesied that a ruler would come from Bethlehem centuries before Jesus' birth (Micah 5:2)." },
  { id: "m30", difficulty: "medium", question: "Who was the high priest during Jesus' trial?", options: ["Annas", "Caiaphas", "Zechariah", "Eli"], correctIndex: 1, explanation: "Caiaphas served as high priest and presided over Jesus' trial before the Sanhedrin (Matthew 26:57)." },
  { id: "m31", difficulty: "medium", question: "How did Jesus calm a storm on the Sea of Galilee?", options: ["He prayed silently", "He rebuked the wind and waves", "He told the disciples to row harder", "He waited for it to pass"], correctIndex: 1, explanation: "Jesus rebuked the wind and said to the waves, 'Peace, be still,' and the storm calmed instantly (Mark 4:39)." },
  { id: "m32", difficulty: "medium", question: "Which two apostles were brothers nicknamed 'Sons of Thunder'?", options: ["Peter and Andrew", "James and John", "Philip and Bartholomew", "Thomas and Matthew"], correctIndex: 1, explanation: "Jesus nicknamed James and John 'Boanerges,' meaning Sons of Thunder (Mark 3:17)." },
  { id: "m33", difficulty: "medium", question: "Who was the Roman governor who sentenced Jesus to death?", options: ["Herod Antipas", "Pontius Pilate", "Felix", "Festus"], correctIndex: 1, explanation: "Pontius Pilate, though he found no fault in Jesus, gave in to the crowd and ordered His crucifixion (Matthew 27)." },
  { id: "m34", difficulty: "medium", question: "Which king had a dream of a giant statue that Daniel interpreted?", options: ["Belshazzar", "Nebuchadnezzar", "Cyrus", "Darius"], correctIndex: 1, explanation: "Daniel interpreted Nebuchadnezzar's dream of a statue representing future kingdoms (Daniel 2)." },
  { id: "m35", difficulty: "medium", question: "Which prophet anointed both Saul and David as king?", options: ["Nathan", "Gad", "Samuel", "Ahijah"], correctIndex: 2, explanation: "Samuel anointed Saul as Israel's first king and later anointed David as his successor (1 Samuel 10, 16)." },
];

const HARD: TriviaQuestion[] = [
  { id: "h01", difficulty: "hard", question: "On what mountain did Noah's ark come to rest?", options: ["Mount Sinai", "Mount Ararat", "Mount Nebo", "Mount Carmel"], correctIndex: 1, explanation: "The ark came to rest on the mountains of Ararat as the floodwaters receded (Genesis 8:4)." },
  { id: "h02", difficulty: "hard", question: "Who served as Moses' spokesman before Pharaoh?", options: ["Aaron", "Joshua", "Caleb", "Nadab"], correctIndex: 0, explanation: "Aaron, Moses' brother, spoke on his behalf because Moses said he was slow of speech (Exodus 4:14-16)." },
  { id: "h03", difficulty: "hard", question: "Who was Moses' sister who watched over him as an infant on the Nile?", options: ["Miriam", "Zipporah", "Elisheba", "Jochebed"], correctIndex: 0, explanation: "Miriam watched over the basket carrying baby Moses and arranged for their mother to nurse him (Exodus 2:4-8)." },
  { id: "h04", difficulty: "hard", question: "Which Moabite woman became the great-grandmother of King David?", options: ["Rahab", "Ruth", "Orpah", "Tamar"], correctIndex: 1, explanation: "Ruth, a Moabite, married Boaz and became the great-grandmother of King David (Ruth 4:17)." },
  { id: "h05", difficulty: "hard", question: "What was the name of Ruth's mother-in-law?", options: ["Naomi", "Deborah", "Hannah", "Leah"], correctIndex: 0, explanation: "Naomi was Ruth's mother-in-law, whom Ruth famously refused to leave (Ruth 1:16)." },
  { id: "h06", difficulty: "hard", question: "Who was the judge and prophetess who led Israel before the kings?", options: ["Deborah", "Huldah", "Miriam", "Anna"], correctIndex: 0, explanation: "Deborah was a prophetess who judged Israel and led them to victory over the Canaanites (Judges 4-5)." },
  { id: "h07", difficulty: "hard", question: "Which general led Israel's army alongside Deborah?", options: ["Barak", "Gideon", "Ehud", "Othniel"], correctIndex: 0, explanation: "Deborah summoned Barak to lead the army against the Canaanite forces (Judges 4:6)." },
  { id: "h08", difficulty: "hard", question: "Who was the Canaanite general defeated by Deborah and Barak?", options: ["Jabin", "Sisera", "Og", "Cushan"], correctIndex: 1, explanation: "Sisera, commander of Jabin's army, was defeated and fled after his forces were routed (Judges 4)." },
  { id: "h09", difficulty: "hard", question: "Who killed the fleeing general Sisera with a tent peg?", options: ["Jael", "Deborah", "Rahab", "Delilah"], correctIndex: 0, explanation: "Jael drove a tent peg through Sisera's temple while he slept in her tent (Judges 4:21)." },
  { id: "h10", difficulty: "hard", question: "Which city's walls collapsed after the Israelites marched around it for seven days?", options: ["Jericho", "Ai", "Hebron", "Shechem"], correctIndex: 0, explanation: "Jericho's walls fell after the Israelites marched around it and blew their trumpets (Joshua 6)." },
  { id: "h11", difficulty: "hard", question: "Who was the Jericho woman who hid the Israelite spies?", options: ["Rahab", "Jael", "Tamar", "Michal"], correctIndex: 0, explanation: "Rahab hid the Israelite spies on her roof and was later spared when Jericho fell (Joshua 2, 6:25)." },
  { id: "h12", difficulty: "hard", question: "What was the name of the garden where Jesus prayed before His arrest?", options: ["Gethsemane", "Eden", "Golgotha", "Kidron"], correctIndex: 0, explanation: "Jesus prayed in agony in the garden of Gethsemane the night before His crucifixion (Matthew 26:36)." },
  { id: "h13", difficulty: "hard", question: "What was the name of the hill where Jesus was crucified?", options: ["Golgotha", "Moriah", "Zion", "Olivet"], correctIndex: 0, explanation: "Jesus was crucified at Golgotha, meaning 'the place of the skull' (Matthew 27:33)." },
  { id: "h14", difficulty: "hard", question: "Which Old Testament book, named after its heroine, never explicitly mentions God?", options: ["Ruth", "Esther", "Judith", "Lamentations"], correctIndex: 1, explanation: "The book of Esther never directly names God, though His providence runs throughout the story." },
  { id: "h15", difficulty: "hard", question: "Who did Philip baptize on the road to Gaza?", options: ["A Roman centurion", "The Ethiopian eunuch", "A Samaritan leper", "A Pharisee"], correctIndex: 1, explanation: "Philip explained the Scriptures to an Ethiopian court official and baptized him on the road to Gaza (Acts 8:26-39)." },
  { id: "h16", difficulty: "hard", question: "Who was the sorcerer in Samaria confronted by Peter?", options: ["Simon Magus", "Elymas", "Bar-Jesus", "Alexander"], correctIndex: 0, explanation: "Simon the Sorcerer tried to buy the power to give the Holy Spirit and was rebuked by Peter (Acts 8:9-24)." },
  { id: "h17", difficulty: "hard", question: "On what island did John receive the visions recorded in Revelation?", options: ["Cyprus", "Patmos", "Crete", "Malta"], correctIndex: 1, explanation: "John received his revelation while exiled on the island of Patmos (Revelation 1:9)." },
  { id: "h18", difficulty: "hard", question: "Which Roman centurion was converted after a vision, becoming the first recorded Gentile convert?", options: ["Cornelius", "Julius", "Longinus", "Claudius"], correctIndex: 0, explanation: "Cornelius, a devout centurion, was visited by an angel and later baptized by Peter (Acts 10)." },
  { id: "h19", difficulty: "hard", question: "Who was the craftsman God specially gifted to build the tabernacle?", options: ["Bezalel", "Hiram", "Oholiab", "Uzziel"], correctIndex: 0, explanation: "God filled Bezalel with skill and craftsmanship to build the tabernacle and its furnishings (Exodus 31:1-5)." },
  { id: "h20", difficulty: "hard", question: "Who was the king of Salem and priest who blessed Abraham?", options: ["Melchizedek", "Abimelech", "Chedorlaomer", "Arioch"], correctIndex: 0, explanation: "Melchizedek, king of Salem and priest of God Most High, blessed Abraham after his victory in battle (Genesis 14:18-20)." },
  { id: "h21", difficulty: "hard", question: "Who was Abraham's nephew rescued from the destruction of Sodom?", options: ["Lot", "Nahor", "Haran", "Terah"], correctIndex: 0, explanation: "Lot, Abraham's nephew, was rescued by angels before Sodom was destroyed (Genesis 19)." },
  { id: "h22", difficulty: "hard", question: "Who was Isaac's wife, chosen at a well?", options: ["Rebekah", "Rachel", "Leah", "Keturah"], correctIndex: 0, explanation: "Rebekah was chosen for Isaac after she offered water to Abraham's servant and his camels at a well (Genesis 24)." },
  { id: "h23", difficulty: "hard", question: "What were the names of Jacob's two wives?", options: ["Leah and Rachel", "Rebekah and Rachel", "Leah and Zilpah", "Bilhah and Rachel"], correctIndex: 0, explanation: "Jacob married the sisters Leah and Rachel, daughters of Laban (Genesis 29)." },
  { id: "h24", difficulty: "hard", question: "What was the name of Jacob's daughter mentioned in Genesis 34?", options: ["Dinah", "Tamar", "Asenath", "Serah"], correctIndex: 0, explanation: "Dinah, Jacob and Leah's daughter, is central to the account in Genesis 34." },
  { id: "h25", difficulty: "hard", question: "Which prophet was told by God to marry a woman named Gomer as a symbolic act?", options: ["Hosea", "Joel", "Nahum", "Obadiah"], correctIndex: 0, explanation: "God told Hosea to marry Gomer to illustrate Israel's unfaithfulness and God's persistent love (Hosea 1:2-3)." },
  { id: "h26", difficulty: "hard", question: "What was the name of the Assyrian city Jonah was sent to warn?", options: ["Nineveh", "Babylon", "Tarshish", "Damascus"], correctIndex: 0, explanation: "God sent Jonah to warn the great city of Nineveh to repent (Jonah 1:2, 3:1-4)." },
  { id: "h27", difficulty: "hard", question: "On what mountain did Elijah defeat the prophets of Baal?", options: ["Mount Carmel", "Mount Tabor", "Mount Hermon", "Mount Gilboa"], correctIndex: 0, explanation: "Elijah's contest with the prophets of Baal took place on Mount Carmel (1 Kings 18:19-40)." },
  { id: "h28", difficulty: "hard", question: "Which servant of Elisha was struck with leprosy for secretly accepting payment from Naaman?", options: ["Gehazi", "Jehu", "Obadiah", "Baruch"], correctIndex: 0, explanation: "Gehazi lied to obtain payment from Naaman and was struck with the leprosy Naaman had been healed of (2 Kings 5:20-27)." },
  { id: "h29", difficulty: "hard", question: "What skin disease afflicted Naaman the Syrian commander before Elisha healed him?", options: ["Leprosy", "Boils", "Blindness", "Paralysis"], correctIndex: 0, explanation: "Naaman was healed of leprosy after dipping seven times in the Jordan River as Elisha instructed (2 Kings 5)." },
  { id: "h30", difficulty: "hard", question: "Which book of the Bible describes a valley of dry bones coming to life?", options: ["Ezekiel", "Daniel", "Jeremiah", "Isaiah"], correctIndex: 0, explanation: "Ezekiel's vision of the valley of dry bones symbolized God restoring Israel to life (Ezekiel 37)." },
];

export const TRIVIA_QUESTIONS: TriviaQuestion[] = [...EASY, ...MEDIUM, ...HARD];

const TRIVIA_BY_ID: Record<string, TriviaQuestion> = Object.fromEntries(
  TRIVIA_QUESTIONS.map(q => [q.id, q]),
);

// Resolves a fixed set of question ids (as stored on Challenge.triviaQuestionIds)
// back to full questions, preserving order. Unknown ids are dropped.
export function getTriviaQuestionsByIds(ids: string[]): TriviaQuestion[] {
  return ids.map(id => TRIVIA_BY_ID[id]).filter((q): q is TriviaQuestion => !!q);
}

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Samples `count` questions from the given difficulty, preferring ones not in
// `excludeIds` (recently used) so games rarely repeat, falling back to the full
// bucket if exclusion would leave too few to fill the game.
export function pickTriviaQuestions(
  difficulty: TriviaDifficulty,
  count: number,
  excludeIds: string[] = [],
): TriviaQuestion[] {
  const bucket = TRIVIA_QUESTIONS.filter(q => q.difficulty === difficulty);
  const exclude = new Set(excludeIds);
  const fresh = bucket.filter(q => !exclude.has(q.id));
  const pool = fresh.length >= count ? fresh : bucket;
  return shuffle(pool).slice(0, count);
}
