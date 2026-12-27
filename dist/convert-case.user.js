// ==UserScript==
// @name         Convert Case
// @namespace    local.maaren.userscripts
// @version      0.2.0
// @description  Convert selected text between cases (port of Convert Case 2.6.0)
// @match        *://*/*
// @run-at       document-end
// @inject-into  auto
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.setClipboard
// @noframes
// ==/UserScript==

// Convert Case v1 — Safari Userscripts port of the Firefox
// extension "Convert Case: Text Case Converter" v2.6.0 (XPI id
// {356d3987-45f1-4dd6-8fc2-4f03189e8812}).
//
// Shortcuts on a non-collapsed selection:
//   Alt+Shift+1 lowercase     Alt+Shift+2 UPPERCASE     Alt+Shift+3 Title Case
//   Alt+Shift+4 Sentence case Alt+Shift+5 camelCase     Alt+Shift+6 snake_case
//   Alt+Shift+7 kebab-case    Alt+Shift+8 CONSTANT_CASE Alt+Shift+9 slug
//   Alt+Shift+0 inverse
//
// Editable targets (input / textarea / contenteditable) are replaced in place;
// plain page text is converted onto the clipboard with a small "Copied: …" toast.
// Password fields are ignored. A tiny floating toolbar (lower / UPPER / Title /
// snake) appears on a selection; settings live in GM storage under `cc.settings`.
//
// Original extraction: src/convert-case/original/ (read-only, never edited).
// Only the pure case-conversion engine is copied (verbatim, prettier-formatted);
// the original DOM/UI, background page, context menus and popup were not ported.

(() => {
  'use strict';

  if (typeof window !== 'undefined') {
    if (window.__convertCaseUserscriptLoaded) return;
    window.__convertCaseUserscriptLoaded = true;
  }

  // ==========================================================================
  // 1. Case conversion engine — VERBATIM from original/content/main.js
  //    (the pure block from `var m = …` through `function R(e, t) { … }`).
  //    Original minified identifiers are kept on purpose so the logic stays
  //    line-for-line comparable with the XPI; the original `E` export object is
  //    returned as `cases`. The block is intentionally left un-indented because
  //    a few template literals contain raw newlines. The only edits are
  //    invisible combining marks rewritten as \uXXXX escapes (same code points).
  // ==========================================================================
  // @engine-start
  const cases = (() => {
var m =
    `.NET,3G,4G,5G,AAC,Aaron,AARP,ABAC,ABAP,Abbas,ABC,Abigail,Aboriginal,Abramov,Abu Dhabi,AC,Accenture,Accra,ACH,ACID,ACLU,Acropolis,ActionScript,ActiveCampaign,Actix,Ada,Adam,Adams,Addis Ababa,Adelaide,ADHD,Adia,Adidas,ADL,Adobe,Adventist,AEW,Afghan,Afghanistan,AFL,AFP,African,Afrikaans,AGI,Ahmed,AI,Aiden,AIDS,AIIB,Airbnb,Airbus,AirDrop,Airflow,AirPlay,AirPods,Airtable,AirTag,Aisha,AJAX,AKA,Akamai,Akihabara,Akiko,Akira,Akkadian,al-Khwarizmi,ALB,Albania,Albanian,Alejandro,Alexander,Alexei,Alexis,Algeria,Algerian,Algiers,Ali,Alice,Allen,AlloyDB,Almaty,Almeida,Alphabet,Alps,ALS,Altman,Alvarez,Amanda,Amara,Amazon,Amazon River,Amazonia,AMD,American,American Revolution,Amex,Amharic,Amish,Amit,AML,AMOLED,Amplitude,AMQP,Amsterdam,Amy,Ananya,Anarchism,Anatoli,Anderson,Andes,Andorra,Andrea,Andrei,Andrew,Andromeda,Angela,Angkor,Anglican,Angola,AngularJS,Ankara,Ann,Anna,Ansible,Antananarivo,Antarctic,Anthony,Anthropic,Antigua and Barbuda,Antonio,Antwerp,ANZ,AP,Apartheid,APEC,API,APK,Appalachia,AppCode,Appwrite,APR,April,APT,APY,Aquinas,AR,Arab,Arab Spring,Arabic,ArangoDB,Archimedes,Arctic,Argentina,Argentinian,ArgoCD,Aria,Aristotelian,Aristotle,Arjun,ARKit,Armenia,Armenian,Armistice,ARP,Arthur,Arun,Aryan,Asana,ASAP,ASCII,ASD,ASEAN,Ashgabat,Ashley,Ashok,ASI,Asian,ASML,ASP.NET,ASPCA,Assyrian,Astrid,Astro,AT&T,ATF,Athenian,Athens,Atlanta,Atlantic,Atlassian,ATM,ATP,AU,Auckland,August,Augustine,AUM,Austin,Australasia,Australia,Australian,Austria,AutoCAD,Ava,AVI,Avicenna,AVIF,AWOL,AWS,AXA,Axel,Axum,Azerbaijan,Aztec,Azure,B2B,B2C,BA,BaaS,Babbage,Babylonian,Bach,Backbone,BAE,Bafta,Baghdad,Bahai,Bahamas,Bahrain,Bailey,Bain,Baisakhi,Baku,Balkans,Baltimore,Bandar Seri Begawan,Bandcamp,Bangalore,Bangkok,Bangladesh,Bangladeshi,Baptist,Barbados,Barbara,Barcelona,Barclays,Barnes,Baroque,BASE,Basecamp,Bash,Basque,Bastille,BATFE,Bauer,Bay Area,Bayer,BBC,BDD,Becker,Beethoven,Beijing,Beirut,Belarus,Belgium,Belize,Belmopan,Belov,Bengali,Benin,Benjamin,Bennett,BeReal,Bergmann,Berkeley,Berlin,Bermuda,Bernard,BetterStack,Betty,Beverly,Bevy,Bezos,BGP,Bhagavad Gita,BHP,Bhutan,Bianchi,Bible,Biblical,BibTeX,BIC,BigQuery,bin Laden,BIOS,Birmingham,Bishkek,BitBucket,BlackRock,Blake,Bloomberg,Bluesky,BMI,BMP,BMW,Boeing,Bogdanov,Bogota,Bohemian,Bohr,Bolivia,Bollywood,Booker,Bootstrap,Boris,Borneo,Bosch,Bosnia and Herzegovina,Bosnian,Boston,Botswana,Bourbon,Brady,Brandon,Brasilia,Bratislava,Braun,Brazil,Brazilian,Brenda,Brennan,Brevo,Brexit,Brian,BRICS,Brisbane,British,Brittany,Brixton,Broadcom,Broadway,Bronx,Bronze Age,Brooklyn,Bruges,Brunei,Bruno,Brussels,Brutalism,BS,BTW,Bucharest,Buckingham,Budapest,Buddhism,Buddhist,Buenos Aires,Bulgaria,BullMQ,Bun,Burberry,Burke,Burkina Faso,Burmese,Burundi,BWF,BYOB,Byrne,Byzantine,C-SPAN,C#,C++,Cabo Verde,Caddy,Caesar,CAGR,Cairo,Calico,Caltech,Calvin,Calvinist,Cambodia,Cambridge,Camden,Cameroon,Camila,Campbell,Camus,Canada,Canadian,Canberra,Cannes,Cantonese,Canva,Cape Town,Cape Verde,CAPEX,Caribbean,Carl,Carlos,Carmack,Carolyn,CarPlay,Carter,Cartesian,Carthage,Carthaginian,Cartier,Carvalho,Casablanca,CASB,Cassandra,Castillo,Castro,Catalan,Catalonia,Catherine,Catholic,Caucasian,Caucasus,CBO,CBS,CD,CDC,CDK,CDN,CDP,Celtic,Central African Republic,Central America,Central Asia,Central Europe,CEO,Ceph,CERN,Cervantes,CFL,CFO,CFPB,Chad,Chai,Champs-Elysees,Chanel,Charlemagne,Charles,Charlotte,ChatGPT,Chaucer,Chavez,Chelsea,Chen,Chengdu,Chennai,Chernobyl,Cheryl,Chicago,Chile,Chilean,China,Chinese,Chipotle,Chloe,Cho,Choi,Chomsky,Chongqing,Chopin,Christian,Christianity,Christina,Christine,Christmas,Christopher,CHRO,Churchill,CI,CIA,Cilium,Cincinnati,CIO,CircleCI,Cisco,Citi,Civil War,Clara,Clark,Cleopatra,Cleveland,CLI,ClickHouse,ClickUp,CLion,Clojure,Cloudflare,CloudFormation,CloudFront,CloudWatch,CMO,CMS,CNN,CO2,COB,COBOL,Coca-Cola,CockroachDB,CocoaPods,CodePen,CodeSandbox,CoffeeScript,Cohere,Coinbase,Cold War,Cole,Coleman,Collins,Cologne,Colombia,Colombian,Colombo,Colonialism,Colosseum,Columbia,Columbus,Comcast,Comoros,Composer,Confluence,Confluent,Confucianism,Confucius,Congo,Congolese,Contentful,Conti,Convert Case,ConvertKit,COO,COPD,Copenhagen,Copernicus,Cordova,CoreWeave,Cornell,CORS,Corsica,Cortez,Costa,Costa Rica,Costco,CouchDB,Cox,CPC,CPI,CPM,CPO,CPR,CPU,CQRS,Crazy Egg,Crete,CRISPR,CRM,Croatia,Croatian,Crossplane,CrowdStrike,CRUD,Crusades,Cruz,CSO,CSR,CSRF,CSS,CSV,CT,CTA,CTO,CTR,Cuba,Cuban,Cubism,Cultural Revolution,CUNY,Curie,CVS,Cynthia,Cypress,Cyprus,Czech,Czech Republic,Czechia,D2C,D3.js,da Vinci,DaaS,Dadaism,Dagger,Dakar,Dali,Dallas,Daniel,Danielle,Danish,Dante,Dapr,Dar es Salaam,Dari,Dark Ages,DARPA,Dartmouth,Darwin,Darwinian,Databricks,DataDog,DataGrip,David,Davis,Dawkins,DBS,dbt,DC,DDD,DDoS,DDR,de Gaulle,DEA,Deborah,Debra,December,Deepa,Deepak,DeepMind,DeepSeek,DeGeneres,del Toro,Delhi,Dell,Deloitte,Delphi,DeLuca,DeMarco,Denali,Deng,Denise,Denmark,Dennis,Deno,Denver,Derrida,DeSantis,Descartes,Detroit,DeVito,DevOps,DevSecOps,DevTools,Dhaka,DHCP,DHS,Diana,Diane,Diaz,DiCaprio,Dickens,Dickensian,Diego,Digital Revolution,DigitalOcean,Dijkstra,DiMaggio,Directus,DirectX,Discord,Disney,Diwali,DIY,Django,Djibouti,DL,DLL,DMG,Dmitri,DMP,DMV,DNA,DNS,Docker,DocuSign,DOCX,DOD,DOE,Doha,DOJ,DOM,Dominica,Dominican Republic,Domino,Donald,Donna,DoorDash,Doris,Dorothy,dos Santos,Dostoevsky,Douglas,Doyle,DPhil,DPRK,DragonflyDB,Drizzle,Dropbox,DSP,du Pont,Dubai,Dublin,Dubois,Dubrovnik,DUI,Dunkirk,Dunn,Durand,Dushanbe,Dutch,DVD,DVI,DWI,Dylan,DynamoDB,Dynatrace,Dyson,EarPods,East Africa,East Asia,Easter,Eastern Europe,EasyJet,eBay,EBITDA,EBS,EC2,ECG,ECOWAS,ECR,ECS,Ecuador,EdD,Edinburgh,Edison,EDR,Edward,Edwardian,Edwards,EEG,EEOC,EFT,Egypt,Egyptian,Eid,Einstein,Einsteinian,EKG,EKS,El Paso,El Salvador,Elastic,Elasticsearch,ELB,Elena,Elijah,Elizabeth,Elizabethan,Elsa,ELT,Elysia,EMC,EMF,Emily,Emma,Emmy,Emory,EMR,EMT,England,English,Enlightenment,Envoy,EOD,EPA,EPFL,Epic,Epicurean,Epiphany,EPL,EPS,EPUB,EQ,Equatorial Guinea,Equinix,ER,Eric,Ericsson,Eritrea,Erlang,ERP,esbuild,ESG,ESLint,Esperanto,ESPN,Esposito,Estonia,Estonian,Eswatini,ETA,etcd,ETF,ETH,Ethan,Ethiopia,Ethiopian,ETL,Etna,Eton,EU,Euclid,Eurasia,European,Eva,Evangelical,Evans,Evelyn,Everest,EXE,Existentialism,Express.js,Expressionism,ExpressVPN,EY,F#,F1,FAA,Facebook,FaceTime,FAO,FAQ,Farsi,Fascism,FastAPI,Fastify,Fastly,Fatima,FaunaDB,Faustian,FBI,FBX,FCC,FDA,FDIC,February,FedEx,Fedorov,Felix,FEMA,Feng,Fermi,Fernandez,Fernando,FERPA,Ferrari,Ferreira,Feudalism,Feynman,FFmpeg,FHA,FIBA,Fidelity,FIFA,FIFO,Figma,Fiji,Filipino,FINA,Finland,Finn,Finnish,Firebase,Firestore,Fischer,FitzGerald,FitzPatrick,FitzSimmons,Fivetran,FLAC,Flagsmith,Fleming,Flemish,Florence,Flores,Fluentd,Flutter,FluxCD,Fly.io,FM,FOIA,FOMO,Forbes,Forbidden City,Formik,Fort Worth,Fortinet,Fortran,Fortune,Foucault,FP,France,Frances,Frankfurt,Franklin,French,French Revolution,Freud,Freudian,Freya,Frida,Friday,Friedman,Friedrich,FTC,FTP,FTSE,Fuji,Fujitsu,Fukushima,FullStory,Funafuti,Futurism,FYA,FYI,G20,G7,GAAP,Gabon,Gaborone,Gaelic,Galen,Galician,Galileo,Gallagher,Gallo,Gambia,GameStop,Gandhi,Ganesh,GAO,Garcia,Gary,Gatsby,GCC,GCP,GDP,GE,GED,Gemini,Geneva,Genghis,Gentile,George,Georgetown,Georgia,Georgian,Gerald,German,Germanic,Germany,Gettysburg,Ghana,Ghanaian,Ghent,Gibraltar,GIF,Gilded Age,Gillyon,Ginza,Giovanni,GitHub,GitHub Actions,GitLab,GitOps,Glasgow,GlaxoSmithKline,GLB,Gloria,GLTF,GlusterFS,GM,GMAT,GMO,GoDaddy,Godot,GoLand,Goldberg,Golden Age,Golden Globe,Goldman,Golubev,Gomes,Gomez,Gonzales,Gonzalez,Google,GOP,Gothic,Goya,GP,GPA,GPS,GPU,Gradle,Grafana,Graham,Grammy,Grand Canyon,GraphQL,GRE,Great Barrier Reef,Great Depression,Great Wall,Greco,Greece,Greek,Green Revolution,Greenland,Gregory,Grenada,Greta,Groovy,Groq,gRPC,GSA,Guam,Guangzhou,Guatemala,Gucci,Guggenheim,GUI,GUID,Guinea,Guo,Gupta,Gutenberg,Gutierrez,Guyana,H2O,Habsburg,Hackney,Haiti,Haitian,Halloween,Hamburg,Hamza,Han,Hana,Handel,Hannah,Hanoi,Hans,Hanukkah,Hao,HAProxy,Harajuku,Harare,Harlem,Harold,HarperCollins,Harris,Harrison,Harrow,Hartmann,Harvard,HashiCorp,Haskell,Hassan,Hausa,Havana,Hawking,Haynes,HBO,HDD,HDMI,Heap,Hebrew,Hegel,Hegelian,HEIC,Heidelberg,HEIF,Heisenberg,Hejlsberg,Helen,Hellenistic,Helsinki,Hemingway,Henderson,Henry,Hermes,Hermitage,Hernandez,Heroku,Herrera,Hetzner,Hibernate,Hicks,Hilda,Hilt,Hilton,Himalayas,Hindi,Hindu,Hinduism,HIPAA,Hippocrates,Hiroshi,Hiroshima,Hitachi,HIV,HMAC,Ho Chi Minh City,Hobbes,Hodge,Hoffmann,Holi,Holland,Hollywood,Holocaust,Homebrew,HomeKit,HomePod,Homer,Homeric,Honda,Honduras,Hong Kong,Hono,Horne,Hotjar,HOTP,Houston,Howard,HP,HPV,HR,HSBC,HSM,HTC,HTML,htmx,HTTP,HTTPS,Hu,Huang,Huawei,Hubble,HubSpot,HUD,Hugging Face,Hughes,Hugo,Hulu,Hungarian,Hungary,Hussein,Hyatt,Hyderabad,Hyundai,IAAF,IaaS,IAEA,IAM,IB,IBAN,IBM,ibn Sina,Ibrahim,ICC,Ice Age,Iceland,iCloud,ICMP,ICO,ICRC,ICU,ID,IDE,IDK,Idris,IDS,IEEE,IELTS,IFRS,IFTTT,Igbo,IIT,IKEA,ILO,iMac,ImageMagick,Imani,IMAP,IMD,IMDB,iMessage,IMF,IMHO,IMO,iMovie,Imperialism,Impressionism,INC,Incan,INDD,InDesign,India,Indian,Indianapolis,Indigenous,Indonesia,Indonesian,Industrial Revolution,InfluxDB,Information Age,ING,Ingrid,Innsbruck,Inquisition,INSEAD,Insomnia,Instacart,Instagram,Intel,IntelliJ,INTERPOL,Inuit,InVision,IOC,iOS,IoT,IP,IPA,iPad,iPadOS,iPhone,IPL,IPO,iPod,IPS,IPv4,IPv6,IQ,IR,Iran,Iranian,Iraq,Iraqi,Ireland,Irish,Iron Age,IRS,Isabella,iSCSI,Islam,Islamic,ISO,ISR,Israel,Israeli,Istanbul,Istio,Italian,Italy,Iterable,ITF,Ito,iTunes,ITV,Ivan,Ivanov,IVF,Ivory Coast,Ivy League,iWork,Jackson,Jacob,Jacobean,Jacqueline,Jacques,Jaeger,Jain,Jainism,Jakarta,Jamaica,Jamaican,James,Janet,Jang,Janice,January,Japan,Japanese,Jason,Javanese,JavaScript,JD,Jefferson,Jeffrey,Jekyll,Jenkins,Jennifer,Jeremy,Jerry,Jerusalem,Jesse,Jessica,JetBrains,Jewish,Jianwei,Jimenez,Jing,Jira,Joan,Johannesburg,John,Johnson,Jonathan,Jones,Jordan,Jose,Joseph,Joshua,Jotai,Joyce,JPEG,JPG,JPMorgan,jQuery,JSON,JSX,Judaism,Judith,Judy,Julia,Julie,July,June,Juneteenth,Jupiter,Justin,JWT,Kafka,Kafkaesque,Kai,KAIST,Kala,Kampala,Kang,Kansas City,Kant,Kantian,Kaplan,Karachi,Karen,Karim,Katherine,Kathleen,Kathmandu,Kathryn,Katz,Kavita,Kayla,Kazakhstan,Keith,Kelly,Kenji,Kennedy,Kenneth,Kensington,Kenya,Kenyan,Kepler,Keras,Kevin,KeyCDN,KeyDB,Keynesian,Khalid,Khan,Khmer,Kibana,Kierkegaard,Kigali,Kilimanjaro,Kim,Kimberly,Kingston,Kiribati,Klaviyo,Klein,KMS,Knative,Knuth,Kobayashi,Koch,Kolkata,Korean,Kosovo,Kotlin,Kovalev,Kozlov,KPI,KPMG,Krakatoa,Kremlin,Kroger,Krueger,KTH,Ktor,Kuala Lumpur,Kubernetes,Kumar,Kurdish,Kuwait,Kuznetsov,Kwanzaa,KYC,Kyiv,Kyle,Kyoto,Kyrgyzstan,Lagos,LaGuardia,Lahore,Lakshmi,Lambda,LAN,LangChain,Lange,Lao,Laos,Laravel,Larry,Lars,Las Vegas,LastPass,LaTeX,Latin,Latin America,Latvia,Latvian,LaunchDarkly,Laura,Lauren,Laurent,Lausanne,Lawrence,Layla,LCD,LDAP,Leah,Lebanese,Lebanon,Lebedev,LeBlanc,LeBron,LED,Lefebvre,LeGuin,Lehmann,Lenovo,Leo,Leroy,Lesotho,Lewis,LexisNexis,LG,Li,Liam,Liang,Liberalism,Liberia,LIBOR,Libya,Libyan,Liechtenstein,LIFO,LightGBM,Lilongwe,Lim,Lima,Lin,Lincoln,Linda,LINE,Ling,LinkedIn,Linkerd,Linode,Lionsgate,Lisa,Lisbon,Lisp,Lithuania,Lithuanian,Liu,LiveNation,Liverpool,Ljubljana,LlamaIndex,LLB,LLC,LLM,LLP,Locke,Lockheed,Logan,Logstash,LOI,Lombardi,London,Looker,Lopes,Lopez,Lori,Los Angeles,Louisville,Louvre,Lovelace,Lowe,LP,LPGA,LSAT,LSE,LTD,LTE,Lua,Luanda,Luca,Lucas,Lucia,Luigi,Luis,Luna,Lunar New Year,Luo,Lusaka,Luther,Lutheran,Luxembourg,Luxembourgish,Lyft,Lynch,Lyon,Lyons,M&A,MacArthur,Macau,MacBook,MacDonald,Macedonian,MacGregor,Machiavellian,Machu Picchu,Mack,MacKenzie,MacLeod,MacMillan,macOS,Madagascar,Madison,Madrid,Magellan,Mahayana,Mailchimp,Malawi,Malay,Malaysia,Malaysian,Maldives,Mali,Malta,Manchester,Mancini,Mandarin,Mandela,Manhattan,Manila,Mannheim,Maori,Maputo,Marco,Mardi Gras,Margaret,Maria,MariaDB,Marie,Marilyn,Marino,Marques,Marrakech,Marriott,Mars,Marseille,Marshall Islands,Martha,Martin,Martinez,Marx,Marxism,Marxist,Mary,MasterCard,MasterClass,Mastodon,Mateo,MATLAB,Matplotlib,Matthew,Mauritania,Mauritius,Maven,Max,Maxwell,Maya,Mayan,Mayfair,MBA,McAllister,MCAT,Mcbride,Mccall,McCarthy,Mcclure,McConnell,Mcdaniel,McDonald,Mcgee,McGovern,McGraw-Hill,McGregor,Mcguire,McIntyre,Mckay,Mckee,McKenna,McKenzie,McKinley,Mckinney,McKinsey,McLaughlin,Mclean,McMahon,McMillan,McNamara,McPherson,MD,MDM,MDR,MediaTek,Medieval,Mediterranean,Medvedev,Megan,Mehta,Mei,Meiji,Melanesia,Melanesian,Melbourne,Melissa,Memphis,Mendoza,Mennonite,Menon,Mercedes,Merck,MERCOSUR,Mesopotamia,Metabase,Methodist,Metropolitan,Mexican,Mexico,Mexico City,Meyer,MFA,Mia,Miami,Michael,Michel,Michelangelo,Michelle,Micron,Micronesia,Microsoft,Middle Ages,Middle East,MIDI,Midjourney,Midtown,Miguel,Mikhail,Mikhailov,Milan,Milky Way,Miller,Milo,Milvus,Milwaukee,Ming,Minimalism,MinIO,Minneapolis,Minsk,Miro,Misaki,Mishra,Mistral,MIT,Mitchell,Mixpanel,MKV,ML,MLB,MLS,MMS,MobX,Moderna,Modernism,Modernist,Mogadishu,Mohammed,Moldova,Molina,MoM,Monaco,Monday,Monet,MongoDB,Mongolia,Mongolian,Montenegro,Montevideo,Montmartre,Montreal,MOOC,Moore,Morales,Moreau,Moreno,Morgan,Mormon,Moroccan,Morocco,Morozov,Morris,Moscow,Motorola,MOU,MOV,Mozambique,Mozart,MP3,MP4,MPA,MPLS,MQTT,MR,MRI,mRNA,MS,MSNBC,Mueller,Mughal,Muhammad,MUI,Mumbai,Munich,Murphy,Murray,Muslim,MVP,Myanmar,Myers,MySQL,NAACP,Nadella,NAFTA,Nagasaki,Nagoya,Nair,Nairobi,Nakamura,Namibia,Nancy,Nanjing,Naples,Napoleon,NASA,NASCAR,NASDAQ,Nashville,NAT,Natalie,Nathan,NATO,Nauru,NAV,Navajo,Navratri,NBA,NBC,NCAA,NDA,Nelson,Neo4j,Neoclassical,Nepal,Nepalese,Neptune,NER,NestJS,Nestle,NetApp,Netflix,Netherlands,Netlify,Neumann,New Delhi,New Orleans,New Relic,New York,New Zealand,Newton,Newtonian,Next.js,NFC,NFL,NGINX,NgRx,Nguyen,NHK,NHL,Nia,Niagara Falls,Nicaragua,Nicholas,Nico,Nicole,Nietzsche,Nietzschean,Niger,Nigeria,Nigerian,NIH,Nihilism,NIJ,Nike,Nikitin,Nikolai,Nile River,Nina,NIST,NLB,NLP,NLRB,NLTK,NLU,NOAA,Noah,Nobel,Node.js,Nokia,Nollywood,Nora,Nordic,NordVPN,Norman,Normandy,North Africa,North America,North Korea,North Macedonia,Northern Europe,Northrop,Northwestern,Norway,Norwegian,NoSQL,Novartis,November,Novikov,Nowruz,npm,NPR,NPU,npx,NRA,NRL,NSA,NTP,NTSB,NTU,NuGet,NumPy,Nunes,NUS,Nuxt.js,NVIDIA,NVMe,NYSE,NYU,O'Brien,O'Connor,O'Donnell,O'Hara,O'Keefe,O'Leary,O'Malley,O'Neill,O'Reilly,O'Rourke,O'Sullivan,O'Toole,O2,OAS,OAuth,OAuth2,OBJ,Objective-C,OCD,Oceania,OCR,October,ODP,ODS,ODT,OECD,Oedipal,OGG,OIDC,OkHttp,Okinawa,OKR,Okta,Olaf,OLAP,OLED,Oleg,Oliveira,Oliver,Olivia,OLTP,Olympia,Olympics,Oman,Omar,OMB,OneDrive,OneNote,OnePlus,OOO,OOP,OPEC,OpenAI,OpenCV,OpenGL,OpenID,OpenSearch,OpenTelemetry,OPEX,OPM,Oppenheimer,Oppo,Oracle,Orlando,Orlova,ORM,Orthodox,Ortiz,Orwell,Orwellian,OS,Osaka,Oscar,OSCE,OSHA,Oslo,Osman,OSPF,Ottoman,Ouagadougou,OVH,Owen,Owens,Oxbridge,Oxford,P&L,PaaS,PAC,Pacific,Packer,PagerDuty,Pakistan,Pakistani,Palantir,Palau,Palermo,Palestine,Palestinian,Palo Alto,Pamela,Panama,Panama Canal,Panasonic,Pandas,Pandey,Papua New Guinea,Paraguay,Paramaribo,Paramount,Parcel,Paris,Parker,Parthenon,Pascal,Pashto,Passover,Pasteur,PAT,Patagonia,Patel,Patricia,Patrick,Paul,Pavel,Pavlovian,PayPal,PBGC,PBS,PCR,PDF,PE,Pearl Harbor,Pedro,Pelican,Peloton,Pentagon,Pentecost,Pentecostal,Pepsi,Pereira,Perez,Perl,Perplexity,Perry,Persian,Perth,Peru,Peruvian,PETA,Peter,Peterson,Petit,Petra,Petrov,Pfizer,PFL,PGA,pH,PhD,Philadelphia,Philippines,Philips,Phillips,Phnom Penh,Phoenician,PHP,PhpStorm,Picasso,Pichai,Pierre,PIM,PIN,Pinterest,pip,Pittsburgh,PKI,Planck,PlanetScale,Plantagenet,Plato,Platonic,PlayStation,Playwright,PLC,Pluto,PNG,pnpm,Pocketbase,Poland,Polish,Polyakov,Polynesia,Polynesian,Pompeii,POP3,Popov,Populism,Porsche,Portland,Portugal,Portuguese,POSIX,PostgreSQL,PostHog,Postman,Postmodern,Postmodernism,PostScript,POTUS,POV,Powell,PowerPoint,PowerShell,PPC,PPE,PPI,PPTX,PR,Prada,Prado,Prague,PRC,Prefect,Presbyterian,Pretoria,PricewaterhouseCoopers,Princeton,Prisma,Priya,Priyanka,Procter,Prohibition,Prolog,Promethean,Prometheus,Protestant,PSA,PSD,PTO,PTSD,Puerto Rico,Pulitzer,Pulumi,Pune,Punjabi,Purim,PWA,PwC,PyCharm,PyPI,Pyrenees,pytest,Pythagoras,Python,PyTorch,Qatar,Qdrant,Qing,QoQ,QoS,QR,Quaker,Qualcomm,Quechua,Queens,QuestDB,Quinn,Quran,Quranic,RabbitMQ,Rachel,Rafael,RAG,Rahman,Rahul,Railway,Raj,RAM,Ramadan,Ramirez,Ramos,Rao,Rashid,Ravi,Raymond,Raytheon,RBAC,RBC,RDS,React,Realme,Rebecca,Recoil,Reddit,Reddy,Redis,Redshift,Reebok,Reformation,REIT,Rembrandt,Remembrance,Renaissance,Renoir,Replit,REST,RESTful,reStructuredText,RethinkDB,Retool,Retrofit,Reuters,Reyes,Reykjavik,RFC,RFI,RFID,RFP,RFQ,Ribeiro,Ricci,Richard,Richardson,Richmond,Richter,Rider,Riga,Rio de Janeiro,RIP,Rivera,Rivian,Riyadh,RLHF,RNA,ROA,Robert,Roberts,Robinson,Roblox,ROC,Roche,Rockies,Rodriguez,ROE,Roger,Rogers,ROI,Rojas,ROK,Roku,Rolex,Rollup,ROM,Roman,Romania,Romanian,Romano,Romanova,Romansh,Romantic,Romanticism,Rome,Romero,Ronald,Roosevelt,Roppongi,Rosa,Rosen,Rosh Hashanah,Ross,Rossi,Rotterdam,Rousseau,Roux,RPA,rRNA,RSpec,RSVP,RTF,RTL,RTP,RTSP,Ruby on Rails,RubyMine,RudderStack,Rui,Ruiz,Russell,Russia,Russian,Russian Revolution,Ruth,Rwanda,RWTH,RxJava,RxJS,Ryan,Ryanair,Ryu,S3,SaaS,Sacramento,SADC,Sagan,SageMaker,Sahara,Sahel,Saint Kitts,Saint Lucia,Saito,Sakura,Salesforce,Salt Lake City,Salzburg,SAM,Samantha,Samir,SAML,Samoa,Samsung,Samuel,San Antonio,San Diego,San Francisco,San Jose,San Marino,Sanchez,Sanders,Sandra,Sanjay,Sanskrit,Santiago,Santos,SAP,Sapporo,Sara,Sarah,Sardinia,Sartre,SASE,Sass,Sassanid,Sato,Saturday,Saturn,Saudi,Saudi Arabia,SBA,Scala,Scaleway,Scandinavia,Scandinavian,Schaefer,Schmidt,Schmitt,Schneider,Schrodinger,Schroeder,Schulz,Schwab,Schwartz,Schwarz,Scientific Revolution,scikit-learn,SciPy,SCO,Scotland,Scott,Scottish,SCOTUS,SCSS,ScyllaDB,SDK,Seagate,Sean,Seattle,SEC,Segment,SEM,SendGrid,Senegal,SentinelOne,SEO,Seoul,SEPA,September,Serbia,Serbian,Serde,Sergei,SERP,ServiceNow,SES,Seville,Seychelles,SFTP,shadcn,Shah,Shakespeare,Shakespearean,Shang,Shanghai,Shannon,SharePoint,Sharma,Sharon,Shenzhen,Sheraton,Shia,Shibuya,Shinjuku,Shintoism,Shirley,Shopify,Shoreditch,Siberia,Sicily,Sidekiq,SIEM,Siemens,Sierra Leone,Signe,Sikh,Sikhism,Silicon Valley,Silva,Silverman,SIM,Simmons,Simon,Sinatra,Singapore,Singaporean,Singh,SIP,SiriKit,Sita,Skillshare,SLA,Slack,Slavic,Slovak,Slovakia,Slovenia,Slovenian,Smalltalk,Smirnov,Smith,Smithsonian,SMS,SMTP,Snapchat,SNMP,Snowflake,SNS,SOAP,SOAR,SOC,Socrates,Socratic,Sofia,SOFR,Soho,Sokolov,SOLID,SolidWorks,Solomon Islands,Somali,Somalia,Songkran,Sonos,Sony,SOP,Sophia,Sorbonne,Sorokin,SoundCloud,South Africa,South African,South America,South Korea,South Sudan,Southeast Asia,Southern Africa,Southern Europe,Souza,SPA,SPAC,Space Race,SpaceX,spaCy,Spain,Spanish,Sparta,Spartan,Spinoza,Splunk,Spotify,Spring Boot,SQL,SQLite,SQS,Squarespace,Sri Lanka,Sri Lankan,SSA,SSD,SSG,SSH,SSL,SSO,SSP,SSR,St. Clair,St. Louis,StackBlitz,Stalingrad,Stanford,Starbucks,Starlink,STD,Stein,Stella,STEM,Stephanie,Stephen,Steven,Stewart,STI,STL,Stockholm,Stoic,Stone Age,Stonehenge,Storyblok,Storybook,Strapi,Stroustrup,Struts,StubHub,Sudan,Sudanese,Suez Canal,Sufi,Sukkot,Sullivan,Sumerian,Sundance,Sunday,Sunil,Sunita,Sunni,SUNY,Supabase,Superset,Suriname,SurrealDB,Surrealism,Susan,SUV,Suzuki,Svelte,SvelteKit,Sven,SVG,Swahili,SWAT,Sweden,Swedish,SWIFT,SwiftUI,Swiss,Switzerland,SWOT,SWR,Sydney,Syria,Tableau,Tagalog,Tailwind,Tailwind CSS,Taipei,Taiwan,Taiwanese,Tajikistan,Takahashi,Takeshi,Tallinn,Talmud,Talmudic,Tamil,Tampa,Tanaka,Tang,Tanzania,Tanzanian,Taoism,Taoist,Tarasov,Tariq,Tashkent,TaskRabbit,Tasmania,Tate,Tauri,Taylor,TBA,TBD,TBH,Tbilisi,Tchaikovsky,TCP,TDD,TechCrunch,Tegucigalpa,Tehran,Tekton,Tel Aviv,Telegram,Telugu,Temporal,TensorFlow,Teresa,Terraform,Terry,Tesla,TestFlight,Thai,Thailand,Thakur,Thanksgiving,Thebes,Theo,Theravada,Theresa,Thimphu,Thomas,Thompson,Threads,Three.js,Thursday,Tianjin,Tibet,Tibetan,TIFF,TikTok,TimescaleDB,Timor-Leste,Timothy,TL;DR,TLDR,TLS,TOEFL,Togo,Tokio,Tokyo,Tolkien,Tolkienesque,Tolstoy,TOML,Tonga,Tony,Torah,Toronto,Torres,Torvalds,TOS,Toshiba,TOTP,Toyota,TPU,Traefik,Travis CI,Trello,Tribeca,Trinidad and Tobago,tRNA,Troy,tRPC,TSA,TSMC,TSV,TSX,Tudor,Tuesday,TUM,Tundra,Tunis,Tunisia,Tunisian,Turbopack,Turin,Turing,Turkey,Turkish,Turkmenistan,Turner,Turso,Tutankhamun,Tuvalu,TV,tvOS,Twain,Twilio,Twitch,Twitter,Tyler,TypeORM,TypeScript,UAE,UBS,UCL,UCLA,UConn,UDP,UEFA,UEFI,UFC,Uffizi,UFO,Uganda,Ugandan,UI,UK,Ukraine,Ukrainian,UN,UNAIDS,UNDP,UNESCO,UNHCR,UNICEF,Unilever,United Arab Emirates,United Kingdom,United States,Unreal,Upanishads,UPenn,UPI,UPS,Upstash,Uranus,Urdu,URI,URL,Uruguay,USA,USB,USC,USDA,USMCA,USPS,USSR,UUID,UV,UX,Uzbekistan,VA,Vagrant,Valencia,Valentina,Valkey,van Beethoven,van Gogh,Vancouver,Vanderbilt,Vanguard,Vanuatu,Vargas,Vasiliev,Vasquez,Vatican,Vatican City,VBScript,VC,Vedas,Vedic,Venezuela,Venezuelan,Venus,Vercel,Verizon,Verma,Vermeer,Versace,Versailles,Vesak,Vesuvius,VGA,VHDL,Victoria,Victoria Falls,Victorian,Vienna,Vientiane,Vietnam,Vietnamese,Vijay,Viking,Viktor,Vilnius,Virgil,Virginia,visionOS,Vite,Vitest,Vivaldi,Vivo,Vladimir,VLAN,VM,Volkov,Volkswagen,Voltaire,von Braun,von Neumann,VPC,VPN,VR,VS Code,Vue.js,Vultr,W3C,WAF,Wagner,Wahhabi,Wales,Walgreens,Wall Street,Walmart,Walsh,Walter,WAN,Wang,Warhol,Warner,Warsaw,Washington,WASM,Watanabe,watchOS,Watergate,Watson,WAV,Weaviate,WebAssembly,Weber,Webflow,WebKit,WebP,webpack,WebRTC,WebSocket,WebStorm,WeChat,Wednesday,Wei,Weinstein,Weiss,Wellington,Welsh,Wendy,Werner,West Africa,Western Europe,Westminster,WFH,Wharton,WhatsApp,WiFi,William,Williams,Wilson,Windhoek,WIPO,Wittgenstein,Wix,WMV,WNBA,WooCommerce,WordPress,Workday,World War I,World War II,Wozniak,Wright,WSDL,WTA,WTO,Wu,Wuhan,WWE,WWF,Wyndham,Xata,Xcode,XDR,XGBoost,Xhosa,Xia,Xiao,Xiaomi,XLSX,XML,XMLHttpRequest,XMPP,XR,XSS,Xu,Yadav,Yale,Yamamoto,YAML,Yang,Yangon,Yangtze River,Yarn,Yellowstone,Yemen,Yerevan,Yiddish,Yokohama,YOLO,Yom Kippur,Yong,Yoon,Yoruba,Yosemite,YouTube,YoY,Yui,Yuki,Yup,Yusuf,Zachary,Zagreb,Zaitsev,Zambia,Zane,Zanzibar,Zapier,Zara,ZBrush,Zen,Zendesk,Zhang,Zhou,Zhu,Zig,Zimbabwe,Zimmermann,Zipkin,Zod,ZooKeeper,Zoom,Zoroastrianism,Zscaler,Zsh,ZTA,ZTE,Zuckerberg,Zulu,Zuri,Zurich,Zustand,GitHub Copilot,Claude Shannon,Alan Turing,Ada Lovelace,Grace Hopper,Tim Berners-Lee,Linus Torvalds,Dennis Ritchie,Bjarne Stroustrup,Donald Knuth,Brian Kernighan,Ken Thompson,Bell Labs,World Wide Web Consortium,Stack Overflow,OpenStreetMap,Mozilla Foundation,Internet Engineering Task Force,Wikimedia Foundation,Barbara Liskov,Katherine Johnson,Anita Borg,Frances Allen,Radia Perlman,Edsger W. Dijkstra,TAR,RAR,ZIP`.split(
      `,`,
    ),
  h =
    `aboriginal.acid.adobe.aids.airflow.alphabet.amplitude.anarchism.apartheid.apt.arctic.aria.armistice.backbone.baroque.base.basecamp.bash.bevy.bohemian.booker.bootstrap.bourbon.brutalism.bun.byzantine.caddy.calico.chad.chai.china.chipotle.cilium.cob.cohere.cologne.colonialism.composer.confluence.coo.crud.crusades.cubism.cypress.dadaism.dagger.dell.discord.doe.domino.drizzle.elastic.enlightenment.envoy.epic.epiphany.er.evangelical.existentialism.expressionism.fascism.feudalism.fidelity.flutter.fortune.futurism.gothic.groovy.guinea.harrow.heap.hermitage.hibernate.hilt.holocaust.homebrew.homer.id.imperialism.impressionism.indigenous.inquisition.insomnia.iterable.lambda.led.liberalism.line.lisp.looker.lynch.mandarin.mars.mastodon.maven.max.medieval.metropolitan.midtown.minimalism.mit.modernism.modernist.mom.mr.ms.nav.neoclassical.newton.nihilism.oracle.orthodox.pacific.packer.pandas.paramount.parcel.pascal.pat.pelican.peloton.pentagon.perplexity.petit.pin.platonic.playwright.polish.populism.postman.postmodern.postmodernism.prefect.prohibition.queens.rag.railway.ram.react.recoil.reformation.remembrance.renaissance.rest.retrofit.rider.rip.rollup.romantic.romanticism.sass.sec.segment.sim.sip.slack.snowflake.soap.soar.solid.sop.spa.spartan.stem.stoic.storybook.struts.superset.surrealism.svelte.swat.swift.tableau.tailwind.tang.tar.telegram.temporal.terraform.threads.tundra.turkey.turner.twitch.twitter.un.unreal.ups.vagrant.vanguard.wan.workday.yarn.yup.zen.zig.zip.zoom.civil war.crazy egg.dark ages.digital revolution.golden age.green revolution.hugging face.ice age.information age.new relic.space race.spring boot.stack overflow.3g.4g.5g`.split(
      `.`,
    );
function g(e) {
  return e.replace(/İ/g, `i`).toLowerCase();
}
function _(e) {
  if (/[\u10D0-\u10FA\u10FD-\u10FF]/.test(e)) return e;
  if (Object.prototype.hasOwnProperty.call(v, e)) return v[e];
  let t = e.toUpperCase();
  if (t.length > e.length && /[\u1F80-\u1FFC]/.test(e) && t.slice(-1) === `Ι`) {
    let e = t.slice(0, -1) + `\u0345`,
      n = e.normalize(`NFC`);
    return n.length === 1 ? n : e;
  }
  return t.length > e.length && /^\p{Lu}/u.test(t)
    ? t.charAt(0) + t.slice(1).toLowerCase()
    : t;
}
var v = {
    Ǆ: `ǅ`,
    ǅ: `ǅ`,
    ǆ: `ǅ`,
    Ǉ: `ǈ`,
    ǈ: `ǈ`,
    ǉ: `ǈ`,
    Ǌ: `ǋ`,
    ǋ: `ǋ`,
    ǌ: `ǋ`,
    Ǳ: `ǲ`,
    ǲ: `ǲ`,
    ǳ: `ǲ`,
  },
  ee = new Map();
function te(e) {
  let t = ee.get(e);
  return (
    t ||
    ((t = [e.toUpperCase(), _(e), e, e.toLowerCase(), g(e)]),
    e === `İ` && t.push(`I`),
    /[ΣςσΣ]/.test(e) && t.push(`ς`, `σ`, `Σ`),
    (t = [...new Set(t)]),
    ee.set(e, t),
    t)
  );
}
var y = { source: null, result: null, align: null };
function b(e, t) {
  if (typeof e != `string` || t.length === e.length) return;
  if (y.source === e && y.result === t) return y.align;
  let n = ne(e, t);
  return (y = { source: e, result: t, align: n }), n;
}
function ne(e, t) {
  let n = new Int32Array(e.length + 1),
    r = new Int32Array(t.length + 1),
    i = 0;
  for (let a = 0; a < e.length; ) {
    let o = e.charCodeAt(a);
    if ((o < 55296 || o > 57343) && i < t.length) {
      let e = t.charCodeAt(i),
        s = o | 32;
      if (
        o === e ||
        (o < 128 && e < 128 && s === (e | 32) && s >= 97 && s <= 122)
      ) {
        (n[a++] = i), (r[i++] = a - 1);
        continue;
      }
    }
    let s = String.fromCodePoint(e.codePointAt(a)),
      c = te(s).find((e) => t.startsWith(e, i));
    if (c === void 0) return null;
    for (let e = 0; e < s.length; e++) n[a + e] = i;
    for (let e = 0; e < c.length; e++) r[i + e] = a;
    (a += s.length), (i += c.length);
  }
  return i === t.length
    ? ((n[e.length] = t.length),
      (r[t.length] = e.length),
      { toResult: n, toSource: r })
    : null;
}
function x(e, t) {
  if (typeof t != `string` || t.indexOf(`İ`) === -1) return e;
  let n = b(t, e);
  if (n === null) return e;
  let r = [],
    i = 0;
  for (let a = t.indexOf(`İ`); a !== -1; a = t.indexOf(`İ`, a + 1)) {
    let t = n ? n.toResult[a] : a;
    e.charAt(t) !== `I` ||
      (n && n.toResult[a + 1] !== t + 1) ||
      (r.push(e.slice(i, t), `İ`), (i = t + 1));
  }
  return r.length ? (r.push(e.slice(i)), r.join(``)) : e;
}
var re = /^[a-zA-ZÀ-ɏ](?:[a-zA-ZÀ-ɏ'’0-9.\-]*[a-zA-ZÀ-ɏ0-9])?$/;
function ie(e) {
  let t = new Map();
  for (let e of m) t.set(g(e), e);
  let n = new Set(h);
  if (e) for (let r of e) r && (t.set(g(r), r), n.delete(g(r)));
  let r = [],
    i = [],
    a = [];
  return (
    t.forEach((e) => {
      e.indexOf(` `) === -1 ? (re.test(e) ? r.push(e) : a.push(e)) : i.push(e);
    }),
    i.sort((e, t) => t.length - e.length),
    a.sort((e, t) => t.length - e.length),
    {
      ambiguous: n,
      singleMap: new Map(r.map((e) => [g(e), e])),
      multiMap: new Map(i.map((e) => [g(e), e])),
      multiRegex: i.length > 0 ? ae(i) : null,
      symbolMap: new Map(a.map((e) => [g(e), e])),
      symbolRegex: a.length > 0 ? ae(a) : null,
    }
  );
}
function ae(e) {
  let t = (e) => e.replace(/[.*+?^${}()|[\]\\]/g, `\\$&`),
    n = e.flatMap((e) => (e.includes(`İ`) ? [e, g(e)] : [e]));
  return RegExp(
    `(^|[^\\p{L}\\p{M}\\p{N}_])(` +
      n.map(t).join(`|`) +
      `)(?![\\p{L}\\p{M}\\p{N}_])`,
    `giu`,
  );
}
var oe = null,
  S = { key: null, maps: null };
function se(e) {
  if (!e || !e.length) return oe || (oe = ie());
  let t = e.join(`
`);
  return S.key !== t && (S = { key: t, maps: ie(e) }), S.maps;
}
function ce(e, t, n) {
  if (t && t.proper_nouns_enabled === !1) return e;
  let {
      ambiguous: r,
      singleMap: i,
      multiMap: a,
      multiRegex: o,
      symbolMap: s,
      symbolRegex: c,
    } = se(t && t.proper_nouns_custom),
    l = typeof n == `string`,
    u = l ? b(n, e) : null;
  function d(e, t, i) {
    return (
      !r.has(g(i)) ||
      (!l || u === null
        ? e
        : u
          ? n.slice(u.toSource[t], u.toSource[t + e.length])
          : n.substr(t, e.length)
      ).slice(0, i.length) === i
    );
  }
  return (
    o &&
      (e = e.replace(o, (e, t, n, r) => {
        let i = a.get(g(n));
        return !i || !d(n, r + t.length, i) ? e : t + i;
      })),
    (e = e.replace(
      /[a-zA-ZÀ-ɏ](?:[a-zA-ZÀ-ɏ'’0-9.\-]*[a-zA-ZÀ-ɏ0-9])?/g,
      (e, t) => {
        let n = g(e),
          r = i.get(n),
          a = ``;
        if (r === void 0) {
          let t = n.replace(/['’]s$/i, ``);
          if (t === n || !i.has(t)) return e;
          (r = i.get(t)), (a = e.slice(t.length));
        }
        return d(e, t, r) ? r + a : e;
      },
    )),
    c &&
      (e = e.replace(c, (e, t, n, r) => {
        let i = s.get(g(n));
        return !i || !d(n, r + t.length, i) ? e : t + i;
      })),
    x(e, n)
  );
}
var le = { applyProperNouns: ce },
  C = [
    `a`,
    `an`,
    `and`,
    `as`,
    `at`,
    `but`,
    `by`,
    `en`,
    `for`,
    `in`,
    `nor`,
    `of`,
    `on`,
    `or`,
    `per`,
    `the`,
    `to`,
    `vs`,
    `via`,
  ],
  ue = [
    `a`,
    `an`,
    `and`,
    `as`,
    `at`,
    `but`,
    `by`,
    `en`,
    `for`,
    `if`,
    `in`,
    `is`,
    `of`,
    `on`,
    `or`,
    `the`,
    `to`,
    `via`,
    `vs`,
  ];
function de(e) {
  if (!Array.isArray(e)) return C.slice();
  let t = [
      ...new Set(e.map((e) => e.trim().toLowerCase()).filter(Boolean)),
    ].sort(),
    n = ue.slice().sort();
  return t.length === n.length && t.every((e, t) => e === n[t])
    ? C.slice()
    : e.slice();
}
var w = le.applyProperNouns;
function T(e) {
  if (e && e.language && e.language !== `auto`)
    return e.language.split(`_`)[0].toLowerCase();
  try {
    if (typeof chrome < `u` && chrome.i18n && chrome.i18n.getUILanguage)
      return chrome.i18n.getUILanguage().split(/[-_]/)[0].toLowerCase();
  } catch {}
  try {
    if (typeof navigator < `u` && navigator.language)
      return navigator.language.split(/[-_]/)[0].toLowerCase();
  } catch {}
  return `en`;
}
var fe = {
    fr: `le.la.les.un.une.des.du.de.d'.l'.à.au.aux.en.dans.par.pour.sur.sous.chez.vers.avec.sans.entre.contre.depuis.pendant.envers.malgré.sauf.selon.suivant.contrairement.quant.jusque.hors.moyennant.faute.près.vis-à-vis.après.avant.derrière.devant.durant.parmi.via`.split(
      `.`,
    ),
    de: [
      `ab`,
      `an`,
      `auf`,
      `aus`,
      `bei`,
      `bis`,
      `da`,
      `ein`,
      `eine`,
      `einer`,
      `eines`,
      `für`,
      `gegen`,
      `im`,
      `in`,
      `mit`,
      `nach`,
      `seit`,
      `unter`,
      `von`,
      `vor`,
      `zu`,
      `zum`,
      `zur`,
      `zwischen`,
    ],
    es: [
      `a`,
      `ante`,
      `bajo`,
      `cabe`,
      `con`,
      `contra`,
      `de`,
      `desde`,
      `durante`,
      `en`,
      `entre`,
      `hacia`,
      `hasta`,
      `mediante`,
      `para`,
      `por`,
      `según`,
      `sin`,
      `so`,
      `sobre`,
      `tras`,
      `versus`,
      `vía`,
    ],
    it: `a.al.alla.alle.con.da.di.del.della.delle.in.per.su.tra.fra.gli.il.la.le.lo.nel.nella.nei.nelle.sul.sulla.sui.sulle`.split(
      `.`,
    ),
  },
  E = {
    toLowerCase: me,
    toUpperCase: Se,
    toSentenceCase: Me,
    toCapitalizedCase: Pe,
    toAlternatingCase: Le,
    toInverseCase: Re,
    toTitleCase: Ie,
    toSlug: rt,
    toCamelCase: Ve,
    toPascalCase: He,
    toSnakeCase: Ue,
    toConstantCase: We,
    toKebabCase: Ge,
    toDotCase: Ke,
    toNoAccents: it,
    toNoCase: qe,
    applyProperNouns: w,
    withEdges: pe,
    transliterations: et,
    TITLE_CASE_EXCEPTIONS: C,
  };
function pe(e, t, { lead: n = !0, trail: r = !0 } = {}) {
  let [, i, a, o] = /^(\s*)([\s\S]*?)(\s*)$/.exec(e);
  return a
    ? (n || ((a = i + a), (i = ``)), r || ((a += o), (o = ``)), i + t(a) + o)
    : e;
}
function me(e) {
  return g(e);
}
var D = `\u0300\u0301\u0302\u0303\u0311\u0342`,
  he = `\u0304\u0306\u0313\u0314\u0343`,
  ge = /^(?=\p{L})(?:(?=\p{Script=Greek})[Ͱ-Ͽἀ-῿]|Ω)$/u,
  _e = /[\p{Lu}\p{Ll}\p{Lt}]/u,
  ve = /[\p{Mn}\p{Me}\p{Cf}\p{Lm}\p{Sk}'.:··՟״‘’․‧︓﹒﹕＇．：]/u;
function ye(e) {
  return D.includes(e) || he.includes(e) || `\u0308\u0344\u0345`.includes(e);
}
function be(e, t) {
  for (; t < e.length; t++) if (!ve.test(e[t])) return _e.test(e[t]);
  return !1;
}
function xe(e) {
  let t = Array.from(e),
    n = ``,
    r = !1,
    i = ``;
  for (let e = 0; e < t.length; e++) {
    let a = t[e],
      o = ve.test(a) ? r : _e.test(a);
    if (!ge.test(a)) {
      (n += a.toUpperCase()), (r = o), (i = ``);
      continue;
    }
    let s = Array.from(a.normalize(`NFD`)),
      c = s[0].toUpperCase(),
      l = !1,
      u = !1,
      d = !1,
      f = 0;
    for (let e of s.slice(1))
      D.includes(e) ? (l = !0) : e === `\u0308` ? (u = !0) : e === `\u0345` && f++;
    let p = l,
      m = `ΑΕΗΙΟΥΩ`.includes(c);
    for (
      m &&
      i &&
      (c === `Ι` || c === `Υ`) &&
      (i === `precomposed` ? (u = !0) : (d = !0));
      e + 1 < t.length && ye(t[e + 1]);

    ) {
      let n = t[++e];
      D.includes(n)
        ? (l = !0)
        : n === `\u0308`
          ? (d = !0)
          : n === `\u0344`
            ? (d = l = !0)
            : n === `\u0345` && f++;
    }
    i = m && l && !u ? (p ? `precomposed` : `combining`) : ``;
    let h = !1;
    c === `Η` && l && !f && !r && !be(t, e + 1)
      ? p
        ? (c = `Ή`)
        : (h = !0)
      : u &&
        (c === `Ι` || c === `Υ`) &&
        ((c = c === `Ι` ? `Ϊ` : `Ϋ`), (u = d = !1)),
      (n += c),
      (u || d) && (n += `\u0308`),
      h && (n += `\u0301`),
      (n += `Ι`.repeat(f)),
      (r = o);
  }
  return n;
}
function Se(e, t) {
  let n = T(t);
  return n === `el`
    ? xe(e)
    : (n === `de` && (e = e.replace(/ß/g, `ẞ`)), e.toUpperCase());
}
var Ce = `"'”’)]}»`,
  we = `"'“‘„([{«¿¡`,
  Te = [
    `e.g`,
    `i.e`,
    `vs`,
    `cf`,
    `approx`,
    `dr`,
    `mr`,
    `mrs`,
    `ms`,
    `prof`,
    `sr`,
    `jr`,
    `st`,
  ],
  Ee =
    /^["'“‘(]*(?:I|You|He|She|It|We|They|This|That|These|Those|There|The|A|An|But|And|So|If|When|What|In|On|At|My|Our|His|Her|Its|Their|Then|However)\b/,
  De = C.map((e) => e.charAt(0).toUpperCase() + e.slice(1));
function Oe(e, t, n) {
  let r = t + 1;
  for (; r < e.length && `.!?"'”’)]}»`.indexOf(e.charAt(r)) !== -1; ) r++;
  if (r < e.length && e.charAt(r).trim() !== ``) return !1;
  if (e.charAt(t) !== `.`) return !0;
  let i = t;
  for (; i > 0 && t - i < 12 && /[\p{L}\p{N}.]/u.test(e.charAt(i - 1)); ) i--;
  let a = e.slice(i, t).toLowerCase();
  return Te.indexOf(a) === -1
    ? /^(?:\p{L}\.)+\p{L}$/u.test(a)
      ? typeof n != `string` || n.length !== e.length
        ? !1
        : Ee.test(n.slice(r).trimStart()) && !Ae(n, t, r)
      : !0
    : !1;
}
var ke = 80;
function Ae(e, t, n) {
  let r = Math.max(0, t - ke),
    i = Math.min(e.length, n + ke),
    a = e.slice(r, t).lastIndexOf(`
`);
  a !== -1 && (r += a + 1);
  let o = e.slice(n, i).indexOf(`
`);
  o !== -1 && (i = n + o);
  let s = e.slice(r, i),
    c = n - r;
  for (; c < s.length && !/\p{L}/u.test(s.charAt(c)); ) c++;
  let l = /\p{L}[\p{L}\p{M}'’]*/gu,
    u = 0,
    d = !0,
    f;
  for (; (f = l.exec(s)) !== null; ) {
    let e = f[0],
      t = d || f.index === c || e.length < 2;
    if (
      ((d = !1),
      t ||
        De.indexOf(e.charAt(0).toUpperCase() + e.slice(1).toLowerCase()) !== -1)
    )
      continue;
    let n = /[\p{Lu}\p{Lt}]/u.test(e);
    if (/^\p{Ll}/u.test(e) && !n) return !1;
    n && u++;
  }
  return u > 0;
}
var O = /(^|[^\p{L}\p{N}])((?:\p{Lu}\.){2,})/gu;
function k(e, t) {
  let n = b(t, e);
  if (n === null) return e;
  let r = [],
    i = 0,
    a;
  for (O.lastIndex = 0; (a = O.exec(t)) !== null; ) {
    let t = a[2];
    if (Te.indexOf(t.slice(0, -1).toLowerCase()) !== -1) continue;
    let o = a.index + a[1].length,
      s = n ? n.toResult[o] : o,
      c = n ? n.toResult[o + t.length] : o + t.length;
    c - s === t.length && (r.push(e.slice(i, s), t), (i = c));
  }
  return r.length ? (r.push(e.slice(i)), r.join(``)) : e;
}
function je(e) {
  return e.replace(/["“„]\p{Ll}/gu, (e) => e.charAt(0) + _(e.slice(1)));
}
function Me(e, t) {
  let n = e,
    r = g(e),
    i = !0,
    a = ``;
  for (let e = 0; e < r.length; e++) {
    let t = r.charAt(e);
    if (
      (/[\uD800-\uDBFF]/.test(t) && e + 1 < r.length && (t += r.charAt(++e)),
      t ===
        `
` || t === `\r`)
    )
      i = !0;
    else if (/[.!?]/.test(t)) {
      if (Oe(r, e, n))
        for (i = !0; e + 1 < r.length && Ce.indexOf(r.charAt(e + 1)) !== -1; )
          t += r.charAt(++e);
    } else
      t.trim() !== `` && i && we.indexOf(t) === -1 && ((t = _(t)), (i = !1));
    a += t;
  }
  return (
    T(t) === `en` && (a = a.replace(Ne, `$1I`)),
    (a = k(x(je(a), n), n)),
    R(w(a, t, n), t)
  );
}
var Ne = /(^|[^\p{L}\p{M}\p{N}_])i(?![\p{L}\p{M}\p{N}_]|\.\p{L})/gu;
function A(e) {
  let t = g(e);
  return (
    (t = t.replace(/^(\S)|\s+(\S)/gu, (e, t, n) => {
      let r = t || n;
      return e.slice(0, e.length - r.length) + _(r);
    })),
    (t = t.replace(/["“„(/]\p{Ll}/gu, (e) => e.charAt(0) + _(e.slice(1)))),
    k(x(t, e), e)
  );
}
function Pe(e, t) {
  return R(w(A(e), t, e), t);
}
var j =
    /[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*(?:-[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*)*/gu,
  M = /[\r\n]|[.?!:;]["'”’)\]]*\s|\s[-–—]\s/,
  Fe = /[\s"'“‘„«(\[{\/–—¿¡]/;
function Ie(e, t) {
  let n = e,
    r = A(e),
    i = T(t),
    a = new Set(
      [...de(t && t.ignore_list), ...(fe[i] || [])]
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean),
    ),
    o = i === `fr`,
    s = [],
    c;
  for (j.lastIndex = 0; (c = j.exec(r)) !== null; )
    s.push({ text: c[0], start: c.index, end: c.index + c[0].length });
  let l = ``,
    u = 0;
  for (let e = 0; e < s.length; e++) {
    let t = s[e],
      n = e === 0 || M.test(r.slice(s[e - 1].end, t.start)),
      i = e === s.length - 1 || M.test(r.slice(t.end, s[e + 1].start)),
      c = t.start === 0 || Fe.test(r.charAt(t.start - 1)),
      d = g(t.text),
      f;
    if (!n && !i && a.has(d)) f = d;
    else if (o && !n && /^[dl]['’]/.test(d))
      f = t.text.charAt(0).toLowerCase() + t.text.slice(1);
    else {
      let e = t.text.split(`-`);
      for (let t = 0; t < e.length; t++)
        if (t > 0 && t < e.length - 1 && a.has(g(e[t]))) e[t] = g(e[t]);
        else if (t > 0 || c) {
          let n = e[t] ? String.fromCodePoint(e[t].codePointAt(0)) : ``;
          e[t] = _(n) + e[t].slice(n.length);
        }
      f = e.join(`-`);
    }
    (l += r.slice(u, t.start) + f), (u = t.end);
  }
  return R(w(k(x(l + r.slice(u), n), n), t, n), t);
}
function Le(e, t) {
  let n = T(t),
    r = n === `tr`,
    i = n === `de`,
    a = e.charAt(0) === e.charAt(0).toLowerCase(),
    o = ``;
  for (let t = 0; t < e.length; t++) {
    let n = e[t];
    (t % 2 == 0 && a) || (t % 2 != 0 && !a)
      ? (o += r && n === `i` ? `İ` : i && n === `ß` ? `ẞ` : n.toUpperCase())
      : (o += g(n));
  }
  return o;
}
function Re(e, t) {
  let n = T(t) === `de`,
    r = ``;
  for (let t of e)
    r += n && t === `ß` ? `ẞ` : t === t.toUpperCase() ? g(t) : t.toUpperCase();
  return r;
}
function N(e, t) {
  return e
    .split(/(\r\n|\r|\n)/)
    .map((e, n) => (n % 2 ? e : t(e)))
    .join(``);
}
var ze =
  /(?:\p{Lu}\p{M}*)+(?=\p{Lu}\p{M}*\p{Ll})|(?:\p{Lu}\p{M}*)?(?:\p{Ll}\p{M}*)+|(?:\p{Lu}\p{M}*)+|(?:\p{L}\p{M}*)+|\p{Nd}+/gu;
function P(e) {
  return (
    (e = e.replace(/(\p{L}\p{M}*)['’](?=\p{L})/gu, `$1`)), e.match(ze) || []
  );
}
var F = g;
function Be(e) {
  let t = String.fromCodePoint(e.codePointAt(0));
  return _(t) + g(e.slice(t.length));
}
function Ve(e) {
  return N(e, (e) =>
    P(e)
      .map((e, t) => (t === 0 ? F(e) : Be(e)))
      .join(``),
  );
}
function He(e) {
  return N(e, (e) => P(e).map(Be).join(``));
}
function Ue(e) {
  return N(e, (e) => P(e).map(F).join(`_`));
}
function We(e) {
  return N(e, (e) => P(e).join(`_`).toUpperCase());
}
function Ge(e) {
  return N(e, (e) => P(e).map(F).join(`-`));
}
function Ke(e) {
  return N(e, (e) => P(e).map(F).join(`.`));
}
function qe(e) {
  return N(e, (e) => P(e).map(F).join(` `));
}
var Je = {
    ß: `ss`,
    æ: `ae`,
    œ: `oe`,
    ø: `o`,
    đ: `d`,
    ð: `d`,
    ł: `l`,
    ı: `i`,
    þ: `th`,
    ħ: `h`,
    ŧ: `t`,
    ŀ: `l`,
    ŋ: `ng`,
    ſ: `s`,
    ĸ: `k`,
  },
  Ye = {
    а: `a`,
    б: `b`,
    в: `v`,
    г: `g`,
    д: `d`,
    е: `e`,
    ё: `yo`,
    ж: `zh`,
    з: `z`,
    и: `i`,
    й: `y`,
    к: `k`,
    л: `l`,
    м: `m`,
    н: `n`,
    о: `o`,
    п: `p`,
    р: `r`,
    с: `s`,
    т: `t`,
    у: `u`,
    ф: `f`,
    х: `kh`,
    ц: `ts`,
    ч: `ch`,
    ш: `sh`,
    щ: `shch`,
    ъ: ``,
    ы: `y`,
    ь: ``,
    э: `e`,
    ю: `yu`,
    я: `ya`,
    ў: `u`,
    ђ: `dj`,
    ј: `j`,
    љ: `lj`,
    њ: `nj`,
    ћ: `c`,
    џ: `dz`,
    ѓ: `gj`,
    ќ: `kj`,
    ѕ: `dz`,
  },
  Xe = { г: `h`, ґ: `g`, и: `y`, і: `i` },
  Ze = { є: `ye`, ї: `yi`, й: `y`, ю: `yu`, я: `ya` },
  Qe = { є: `ie`, ї: `i`, й: `i`, ю: `iu`, я: `ia` },
  $e = {
    α: `a`,
    β: `v`,
    γ: `g`,
    δ: `d`,
    ε: `e`,
    ζ: `z`,
    η: `i`,
    θ: `th`,
    ι: `i`,
    κ: `k`,
    λ: `l`,
    μ: `m`,
    ν: `n`,
    ξ: `x`,
    ο: `o`,
    π: `p`,
    ρ: `r`,
    σ: `s`,
    ς: `s`,
    τ: `t`,
    υ: `y`,
    φ: `f`,
    χ: `ch`,
    ψ: `ps`,
    ω: `o`,
  };
function et() {
  return { ...Je, ...Ye, ...$e, і: `i`, ґ: `g`, є: `ye`, ї: `yi` };
}
function I(e, t) {
  let n = ``;
  for (let r of e) n += Object.prototype.hasOwnProperty.call(t, r) ? t[r] : r;
  return n;
}
function tt(e) {
  return (
    (e = e.replace(
      /[єїйюя]/g,
      (t, n) => (n === 0 || !/\p{L}/u.test(e.charAt(n - 1)) ? Ze : Qe)[t],
    )),
    I(e, Xe)
  );
}
function nt(e) {
  return (
    (e = I(e.toLowerCase().normalize(`NFKC`), Je)),
    (e = e.replace(/[Ѐ-ӿ]+/g, (e) => I(/[іїєґ]/.test(e) ? tt(e) : e, Ye))),
    (e = e
      .normalize(`NFKD`)
      .replace(/([\p{Script=Latin}\p{Script=Greek}])\p{M}+/gu, `$1`)
      .normalize(`NFC`)),
    /[α-ω]/.test(e) && (e = I(e.replace(/ου/g, `ou`), $e)),
    (e = e.replace(/[\u02B0-\u02FF]/g, ``)),
    e.replace(/&/g, ` and `)
  );
}
function rt(e) {
  return N(e, (e) =>
    nt(e)
      .replace(/[\s\-_/\\]+/g, ` `)
      .replace(/[^\p{L}\p{M}\p{Nd} ]/gu, ``)
      .replace(/(^|[^\p{L}\p{M}])\p{M}+/gu, `$1`)
      .trim()
      .replace(/ +/g, `-`),
  );
}
var L = {
  æ: `ae`,
  Æ: `AE`,
  œ: `oe`,
  Œ: `OE`,
  ø: `o`,
  Ø: `O`,
  ł: `l`,
  Ł: `L`,
  đ: `d`,
  Đ: `D`,
  ð: `d`,
  Ð: `D`,
  þ: `th`,
  Þ: `Th`,
  ß: `ss`,
  ı: `i`,
  ħ: `h`,
  Ħ: `H`,
  ŧ: `t`,
  Ŧ: `T`,
};
function it(e) {
  return (
    (e = e.normalize(`NFD`).replace(/[\u0300-\u036f]/g, ``).normalize(`NFC`)),
    e.replace(/[À-ɏ]/g, (e) =>
      Object.prototype.hasOwnProperty.call(L, e) ? L[e] : e,
    )
  );
}
function R(e, t) {
  return T(t) === `sl` ? e.replace(/ I /g, ` i `) : e;
}
return E;
  })();
  // @engine-end

  // ==========================================================================
  // 1b. Text in rich editors — VERBATIM from original/content/main.js as well
  //     (from `var z = …` through `function At(e) { … }`, reprinted by esbuild).
  //     It changes the text nodes one by one, so bold text, links and paragraphs
  //     survive, and it keeps undo working wherever the browser allows that.
  // ==========================================================================
  // @richtext-start
  const richText = ((E) => {
var z = { getSelection: lt, getActiveSelection: U, isScriptlessFrame: ut, process: ft }, B = /* @__PURE__ */ new Set([`SCRIPT`, `STYLE`, `NOSCRIPT`, `TEMPLATE`, `TEXTAREA`]), at = new Set(`ADDRESS.ARTICLE.ASIDE.BLOCKQUOTE.BODY.DD.DETAILS.DIV.DL.DT.FIELDSET.FIGCAPTION.FIGURE.FOOTER.FORM.H1.H2.H3.H4.H5.H6.HEADER.HR.LI.MAIN.NAV.OL.P.PRE.SECTION.SUMMARY.TABLE.TBODY.TD.TFOOT.TH.THEAD.TR.UL`.split(`.`)), V = `[data-lexical-editor],[data-slate-editor],.ProseMirror,.ql-editor,.ck-editor__editable,.public-DraftEditor-content`, ot = `.mce-content-body`, st = 256, ct = /[\p{L}\p{N}]/u, H = E.transliterations();
function lt() {
  let e = U();
  if (!e || e.rangeCount === 0) return;
  let t = e.getRangeAt(0);
  if (!t.collapsed) return t;
}
function U() {
  let e = window, t = dt(document);
  for (; ut(t); ) e = t.contentWindow, t = dt(e.document);
  return e.getSelection();
}
function ut(e) {
  if (!e || e.tagName !== `IFRAME` && e.tagName !== `FRAME`) return false;
  let t;
  try {
    t = e.contentWindow.location.href;
  } catch {
    return false;
  }
  if (t === `about:srcdoc` || t.startsWith(`about:blank`) || t.startsWith(`blob:`)) return true;
  if (typeof e.getAttribute != `function`) return false;
  if (e.hasAttribute(`srcdoc`)) return true;
  let n = (e.getAttribute(`src`) || ``).trim().toLowerCase();
  return n === `` || n === `about:blank` || n.startsWith(`javascript:`);
}
function dt(e) {
  let t = e.activeElement;
  for (; t && t.shadowRoot && t.shadowRoot.activeElement; ) t = t.shadowRoot.activeElement;
  return t;
}
function ft(e, t, { undoable: n = true } = {}) {
  let r = e.startContainer.ownerDocument || e.startContainer, { parts: i, full: a, owners: o } = pt(e);
  if (!i.length) return ``;
  let s = E.withEdges(a, t);
  if (s === a) return s;
  let c = gt(i, a, o, s);
  return yt(r, Dt(e.commonAncestorContainer), i, c, n), s;
}
function pt(e) {
  let t = [], n = ``, r = [], i = null;
  for (let a of mt(e)) {
    if (a.nodeType === 1) {
      n += `
`, r.push(-1);
      continue;
    }
    let o = a === e.startContainer ? e.startOffset : 0, s = a === e.endContainer ? e.endOffset : a.length;
    if (s <= o) continue;
    let c = a.data.slice(o, s), l = ht(a);
    t.length && l !== i && !n.endsWith(`
`) && !c.startsWith(`
`) && (n += `
`, r.push(-1)), i = l;
    let u = t.length;
    t.push({ node: a, start: o, end: s, text: c }), n += c;
    for (let e2 = 0; e2 < c.length; e2++) r.push(u);
  }
  return { parts: t, full: n, owners: r };
}
function mt(e) {
  let t = e.commonAncestorContainer;
  if (t.nodeType === 3) return [t];
  if (W(t)) return [];
  let n = (t.ownerDocument || t).createTreeWalker(t, 5, { acceptNode(t2) {
    return e.intersectsNode(t2) ? t2.nodeType === 3 ? 1 : B.has(G(t2)) ? 2 : G(t2) === `BR` ? 1 : 3 : 2;
  } }), r = [];
  for (; n.nextNode(); ) r.push(n.currentNode);
  return r;
}
function W(e) {
  for (let t = e.nodeType === 1 ? e : e.parentElement; t; t = t.parentElement) if (B.has(G(t))) return true;
  return false;
}
function G(e) {
  return e.tagName.toUpperCase();
}
function ht(e) {
  for (let t = e.parentElement; t; t = t.parentElement) if (at.has(G(t))) return t;
  return null;
}
function gt(e, t, n, r) {
  let i = e.map(() => []);
  if (r.length === t.length) {
    for (let e2 = 0; e2 < r.length; e2++) n[e2] >= 0 && i[n[e2]].push(r[e2]);
    return i.map((e2) => e2.join(``));
  }
  let a = _t(t), o = 0, s = n.find((e2) => e2 >= 0);
  for (let e2 of r) {
    let t2 = null;
    for (let r2 of vt(e2)) {
      let e3 = Math.min(a.chars.length, o + (ct.test(r2) ? st : 1));
      for (let i2 = o; i2 < e3; i2++) if (a.chars[i2] === r2) {
        t2 === null && (t2 = n[a.at[i2]]), o = i2 + 1;
        break;
      }
    }
    t2 === null ? t2 = s : t2 >= 0 && (s = t2), t2 >= 0 && i[t2].push(e2);
  }
  return i.map((e2) => e2.join(``));
}
function _t(e) {
  let t = [], n = [], r = 0;
  for (let i of e) {
    for (let e2 of vt(i)) t.push(e2), n.push(r);
    r += i.length;
  }
  return { chars: t, at: n };
}
function vt(e) {
  let t = e.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(H, t)) return H[t];
  let n = t.toUpperCase().toLowerCase().normalize(`NFD`).replace(/[\u0300-\u036f]/g, ``);
  return Object.prototype.hasOwnProperty.call(H, n) ? H[n] : n || t;
}
function yt(e, t, n, r, i) {
  let a = t && i && t.closest(ot) && n.some((e2, t2) => r[t2] !== e2.text);
  a && K(t), bt(e, t, n, r, i), a && K(t);
}
function bt(e, t, n, r, i) {
  let a = n.filter((e2, t2) => r[t2] !== e2.text);
  if (!a.length) return;
  let o = n[0], s = n[n.length - 1], c = r[n.length - 1];
  if (t && i) {
    if (a.length === 1) {
      let i2 = a[0], l = r[n.indexOf(i2)];
      if (xt(e, t, i2, l)) {
        let t2 = St(e, i2, l);
        if (t2) {
          let n2 = i2 === o ? t2 : { node: o.node, start: o.start }, r2 = i2 === s ? t2 : { node: s.node, end: s.start + c.length };
          J(e, n2.node, n2.start, r2.node, r2.end);
        }
        return;
      }
    } else if (!t.closest(V) && Ct(e, t, n, r)) return;
  }
  n.forEach((e2, t2) => {
    r[t2] !== e2.text && e2.node.replaceData(e2.start, e2.end - e2.start, r[t2]);
  }), t && i && K(t), J(e, o.node, o.start, s.node, s.start + c.length);
}
function xt(e, t, n, r) {
  let i = n.text, a = !!t.closest(V), o = 0;
  for (; !a && o < i.length && o < r.length && i[o] === r[o]; ) o++;
  o > 0 && kt(i.charCodeAt(o - 1)) && o--;
  let s = 0;
  for (; !a && s < i.length - o && s < r.length - o && i[i.length - 1 - s] === r[r.length - 1 - s]; ) s++;
  s > 0 && At(i.charCodeAt(i.length - s)) && s--;
  let c = n.start + o, l = n.end - s, u = r.slice(o, r.length - s);
  return c === 0 && l === n.node.length && /^\s|\s$/.test(u) ? false : (J(e, n.node, c, n.node, l, t), Et(e, u ? `insertText` : `delete`, u));
}
function St(e, t, n) {
  let r = (e2, t2) => e2.replace(/\u00a0/g, ` `) === t2.replace(/\u00a0/g, ` `), i = t.node;
  if (i.isConnected && r(i.data.slice(t.start, t.start + n.length), n)) return { node: i, start: t.start, end: t.start + n.length };
  let a = q(e);
  if (!a || !a.rangeCount) return null;
  let o = a.getRangeAt(0), s = o.endContainer;
  return s.nodeType !== 3 || o.endOffset < n.length || !r(s.data.slice(o.endOffset - n.length, o.endOffset), n) ? null : { node: s, start: o.endOffset - n.length, end: o.endOffset };
}
function Ct(e, t, n, r) {
  let i = n[0], a = n[n.length - 1], o = e.createRange();
  o.setStart(i.node, i.start), o.setEnd(a.node, a.end);
  let s = o.cloneContents(), c = [], l = e.createTreeWalker(s, 5, { acceptNode(e2) {
    return e2.nodeType === 1 ? B.has(G(e2)) ? 2 : 3 : e2.length ? 1 : 3;
  } });
  for (; l.nextNode(); ) c.push(l.currentNode);
  if (c.length !== n.length || c.some((e2, t2) => e2.data !== n[t2].text)) return false;
  c.forEach((e2, t2) => {
    e2.data = r[t2];
  });
  let u = e.createElement(`div`);
  u.appendChild(s);
  let d = e.createRange();
  return d.setStart(i.node, i.start), d.collapse(true), J(e, i.node, i.start, a.node, a.end, t), Et(e, `insertHTML`, u.innerHTML) ? (wt(e, t, d, r.join(``)), true) : false;
}
function wt(e, t, n, r) {
  let i = q(e);
  if (!i || !i.rangeCount) return;
  let a = i.getRangeAt(0), o = { node: a.endContainer, offset: a.endOffset }, s = [Tt(e, t, o, r.length), { node: n.startContainer, offset: n.startOffset }];
  for (let t2 of s) if (t2) try {
    let n2 = e.createRange();
    if (n2.setStart(t2.node, t2.offset), n2.setEnd(o.node, o.offset), n2.toString().replace(/\u00a0/g, ` `) === r.replace(/\u00a0/g, ` `)) {
      J(e, t2.node, t2.offset, o.node, o.offset);
      return;
    }
  } catch {
  }
}
function Tt(e, t, n, r) {
  if (n.node.nodeType !== 3) return null;
  if (n.offset >= r) return { node: n.node, offset: n.offset - r };
  r -= n.offset;
  let i = e.createTreeWalker(t, 4);
  for (i.currentNode = n.node; i.previousNode(); ) {
    let e2 = i.currentNode;
    if (!W(e2)) {
      if (e2.length >= r) return { node: e2, offset: e2.length - r };
      r -= e2.length;
    }
  }
  return null;
}
function Et(e, t, n) {
  try {
    return e.execCommand(t, false, n) === true;
  } catch {
    return false;
  }
}
function Dt(e) {
  let t = e.nodeType === 1 ? e : e.parentElement;
  if (!t || !Ot(t)) return null;
  for (; t.parentElement && Ot(t.parentElement); ) t = t.parentElement;
  return t;
}
function Ot(e) {
  if (typeof e.isContentEditable == `boolean`) return e.isContentEditable;
  if (e.ownerDocument && e.ownerDocument.designMode === `on`) return true;
  let t = e.closest(`[contenteditable]`);
  return !!t && t.getAttribute(`contenteditable`) !== `false`;
}
function K(e) {
  let t = e.ownerDocument.defaultView || window, n = { bubbles: true, composed: true, inputType: `insertReplacementText` }, r = typeof t.InputEvent == `function` ? new t.InputEvent(`input`, n) : new t.Event(`input`, n);
  e.dispatchEvent(r);
}
function q(e) {
  return e === document ? window.getSelection() : e.getSelection();
}
function J(e, t, n, r, i, a) {
  if (t.isConnected && r.isConnected) try {
    a && !a.contains(e.activeElement) && typeof a.focus == `function` && a.focus({ preventScroll: true });
    let o = e.createRange();
    o.setStart(t, n), o.setEnd(r, i);
    let s = q(e);
    s.removeAllRanges(), s.addRange(o);
  } catch {
  }
}
function kt(e) {
  return e >= 55296 && e <= 56319;
}
function At(e) {
  return e >= 56320 && e <= 57343;
}
    return z;
  })(cases);
  // @richtext-end

  // ==========================================================================
  // 2. Userscript glue — replaces the extension's background page, commands,
  //    context menus, popup/options and content-script DOM plumbing.
  //    Only Userscripts-supported APIs are used: GM.getValue, GM.setValue,
  //    GM.setClipboard (plus plain DOM events).
  // ==========================================================================

  const SETTINGS_KEY = 'cc.settings';

  // Stored under `cc.settings` in GM storage (every field is optional). The menu
  // (last button of the toolbar, or Alt+Shift+,) changes everything but `enabled`:
  //   enabled     boolean  false = shortcuts and toolbar off        (default true)
  //   toolbar     boolean  false = no floating toolbar on selection (default true)
  //   language    string   'auto' = navigator.language, else 'en', 'nl', 'de', ...
  //   properNouns boolean  apply the proper-noun dictionary          (default true)
  //   offSites    string[] hostnames where shortcuts and toolbar are off
  const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    toolbar: true,
    language: 'auto',
    properNouns: true,
    offSites: Object.freeze([]),
  });
  const settings = { ...DEFAULT_SETTINGS };
  const isOn = () => settings.enabled && !settings.offSites.includes(location.hostname);

  async function loadSettings() {
    if (typeof GM === 'undefined' || !GM || typeof GM.getValue !== 'function') return;
    try {
      const stored = await GM.getValue(SETTINGS_KEY, null);
      if (stored && typeof stored === 'object') {
        if (typeof stored.enabled === 'boolean') settings.enabled = stored.enabled;
        if (typeof stored.toolbar === 'boolean') settings.toolbar = stored.toolbar;
        if (typeof stored.language === 'string' && stored.language) settings.language = stored.language;
        if (typeof stored.properNouns === 'boolean') settings.properNouns = stored.properNouns;
        if (Array.isArray(stored.offSites)) settings.offSites = stored.offSites.filter((site) => typeof site === 'string');
      } else if (typeof GM.setValue === 'function') {
        // First run: write the defaults so the key exists and can be edited later.
        try {
          await GM.setValue(SETTINGS_KEY, { ...settings });
        } catch (_err) { /* storage is optional */ }
      }
    } catch (err) {
      console.warn('[convert-case] could not load settings:', err);
    }
  }

  // `change` returns the new values. It runs at once, and again on what is stored by then: another tab may have saved
  // something since this page was loaded, and that must not be undone.
  let lastSave = Promise.resolve();
  function saveSettings(change) {
    Object.assign(settings, change());
    lastSave = lastSave.then(async () => {
      await loadSettings();
      Object.assign(settings, change());
      try {
        await GM.setValue(SETTINGS_KEY, { ...settings });
      } catch (err) {
        console.warn('[convert-case] could not save settings:', err);
      }
    });
  }

  // Shortcut map from the Tier 1 plan: Alt+Shift+1..9 and 0. The rest is in the menu.
  // `method` is the matching key on the verbatim `cases` object (original `E`).
  const ACTIONS = {
    lower: { label: 'lowercase', method: 'toLowerCase', digit: '1', button: 'lower' },
    upper: { label: 'UPPERCASE', method: 'toUpperCase', digit: '2', button: 'UPPER' },
    title: { label: 'Title Case', method: 'toTitleCase', digit: '3', button: 'Title' },
    sentence: { label: 'Sentence case', method: 'toSentenceCase', digit: '4' },
    camel: { label: 'camelCase', method: 'toCamelCase', digit: '5' },
    snake: { label: 'snake_case', method: 'toSnakeCase', digit: '6', button: 'snake' },
    kebab: { label: 'kebab-case', method: 'toKebabCase', digit: '7' },
    constant: { label: 'CONSTANT_CASE', method: 'toConstantCase', digit: '8' },
    slug: { label: 'slug', method: 'toSlug', digit: '9' },
    inverse: { label: 'inverse', method: 'toInverseCase', digit: '0' },
    capitalized: { label: 'Capitalized Case', method: 'toCapitalizedCase' },
    alternating: { label: 'AlTeRnAtInG', method: 'toAlternatingCase' },
    pascal: { label: 'PascalCase', method: 'toPascalCase' },
    dot: { label: 'dot.case', method: 'toDotCase' },
    noAccents: { label: 'no accents', method: 'toNoAccents' },
    noCase: { label: 'no case', method: 'toNoCase' },
  };
  const DIGIT_ACTIONS = {};
  for (const id of Object.keys(ACTIONS)) if (ACTIONS[id].digit) DIGIT_ACTIONS['Digit' + ACTIONS[id].digit] = id;
  const TOOLBAR_ACTIONS = Object.keys(ACTIONS).filter((id) => ACTIONS[id].button);

  // <input> types whose selectionStart/selectionEnd are meaningful besides
  // password (which is ignored entirely). Unknown types normalise to "text".
  const TEXT_INPUT_TYPES = new Set(['text', 'search', 'url', 'tel']);

  const TOOLBAR_HOST_ID = 'convert-case-toolbar-host';
  const TOAST_HOST_ID = 'convert-case-toast-host';

  let toolbarHost = null;
  let toolbarSnap = null;
  let toolbarVisible = false;
  let toolbarTimer = 0;
  let menu = null;
  let toastHost = null;
  let toastEl = null;
  let toastTimer = 0;

  // --------------------------------------------------------------------------
  // Selection / target detection
  // --------------------------------------------------------------------------

  function isPasswordField(el) {
    return !!el && el.tagName === 'INPUT' && String(el.type || '').toLowerCase() === 'password';
  }

  function deepActiveElement() {
    let el = document.activeElement;
    for (let i = 0; i < 20 && el && el.shadowRoot && el.shadowRoot.activeElement; i++) {
      el = el.shadowRoot.activeElement;
    }
    return el || null;
  }

  function closestEditableRoot(node) {
    if (!node) return null;
    if (document.designMode === 'on') return document.body || document.documentElement;
    const el = node.nodeType === 1 ? node : node.parentElement || null;
    if (!el) return null;
    if (typeof el.isContentEditable === 'boolean') {
      if (!el.isContentEditable) return null;
      let root = el;
      while (root.parentElement && root.parentElement.isContentEditable) root = root.parentElement;
      return root;
    }
    const holder = typeof el.closest === 'function' ? el.closest('[contenteditable]') : null;
    if (!holder) return null;
    const attr = (holder.getAttribute('contenteditable') || '').toLowerCase();
    return attr === 'false' ? null : holder;
  }

  function isInOurUi(node) {
    if (!node) return false;
    if (toolbarHost && (node === toolbarHost || toolbarHost.contains(node))) return true;
    if (toastHost && (node === toastHost || toastHost.contains(node))) return true;
    return false;
  }

  // Returns null when there is nothing to convert (collapsed selection, password
  // field, unsupported input type, ...). Otherwise one of:
  //   { kind: 'input',    text, el, start, end }  editable input / textarea
  //   { kind: 'editable', text, root, range }     contenteditable region
  //   { kind: 'copy',     text, range?, el? }     plain page text / readonly field
  function readSelection() {
    const active = deepActiveElement();
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
      if (active.tagName === 'INPUT') {
        const type = String(active.type || 'text').toLowerCase();
        if (type === 'password') return null; // password fields are never touched
        if (!TEXT_INPUT_TYPES.has(type)) return null; // e.g. email/number: no selection API
      }
      if (active.disabled) return null;
      let start;
      let end;
      try {
        start = active.selectionStart;
        end = active.selectionEnd;
      } catch (_err) {
        return null;
      }
      if (typeof start !== 'number' || typeof end !== 'number' || start === end) return null;
      const value = String(active.value);
      if (start < 0) start = 0;
      if (end > value.length) end = value.length;
      if (end <= start) return null;
      const text = value.slice(start, end);
      if (!text) return null;
      return { kind: active.readOnly ? 'copy' : 'input', text, el: active, start, end };
    }

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
    const range = sel.getRangeAt(0);
    if (range.collapsed) return null;
    const text = sel.toString();
    if (!text) return null;
    if (isInOurUi(range.commonAncestorContainer)) return null;
    const startRoot = closestEditableRoot(sel.anchorNode || range.startContainer);
    const endRoot = closestEditableRoot(sel.focusNode || range.endContainer);
    if (startRoot && endRoot && startRoot === endRoot) {
      return { kind: 'editable', text, root: startRoot, range: range.cloneRange() };
    }
    return { kind: 'copy', text, range: range.cloneRange() };
  }

  // --------------------------------------------------------------------------
  // Conversion (verbatim engine) — whitespace edges are preserved like the
  // original's E.withEdges(a, t); language/proper-noun settings are passed in
  // exactly as the original passes its stored `settings` object.
  // --------------------------------------------------------------------------

  function converter(actionId) {
    const fn = cases[ACTIONS[actionId].method];
    const caseOptions = {
      language: settings.language,
      proper_nouns_enabled: settings.properNouns !== false,
    };
    return (core) => fn(core, caseOptions);
  }

  function convertText(actionId, rawText) {
    return cases.withEdges(rawText, converter(actionId));
  }

  // --------------------------------------------------------------------------
  // Clipboard + toast (non-editable page text, or editable fallback)
  // --------------------------------------------------------------------------

  async function copyToClipboard(text) {
    if (typeof GM !== 'undefined' && GM && typeof GM.setClipboard === 'function') {
      try {
        // Userscripts answers false when macOS did not take the text.
        if ((await GM.setClipboard(text)) !== false) return true;
      } catch (err) {
        console.warn('[convert-case] GM.setClipboard failed:', err);
      }
    }
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_err) { /* fall through */ }
    return false;
  }

  async function copyAndToast(text, label) {
    const ok = await copyToClipboard(text);
    showToast(ok ? `Copied: ${label}` : `Copy failed: ${label}`);
  }

  // --------------------------------------------------------------------------
  // Shared shadow-DOM hosts: page CSS cannot reach inside, and no <style>
  // element is injected (works under strict CSP / Trusted Types pages).
  // --------------------------------------------------------------------------

  function setHostStyle(host, prop, value) {
    host.style.setProperty(prop, value, 'important');
  }

  function createHost(id) {
    const host = document.createElement('div');
    host.id = id;
    setHostStyle(host, 'all', 'initial');
    setHostStyle(host, 'position', 'fixed');
    setHostStyle(host, 'z-index', '2147483647');
    setHostStyle(host, 'display', 'none');
    setHostStyle(host, 'pointer-events', 'none');
    return host;
  }

  function appendHost(host) {
    (document.body || document.documentElement).appendChild(host);
  }

  function ensureToast() {
    if (toastHost && toastHost.isConnected && toastEl) return toastEl;
    const host = createHost(TOAST_HOST_ID);
    setHostStyle(host, 'left', '50%');
    setHostStyle(host, 'bottom', '28px');
    setHostStyle(host, 'transform', 'translateX(-50%)');
    const shadow = host.attachShadow({ mode: 'open' });
    const el = document.createElement('div');
    el.style.cssText = [
      'box-sizing: border-box',
      'max-width: 80vw',
      'padding: 8px 14px',
      'border-radius: 8px',
      'background: rgba(17, 24, 39, 0.94)',
      'color: #ffffff',
      'box-shadow: 0 4px 16px rgba(0, 0, 0, 0.28)',
      'font: 500 13px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
      'white-space: nowrap',
      'overflow: hidden',
      'text-overflow: ellipsis',
      'text-align: center',
      'user-select: none',
      '-webkit-user-select: none',
    ].join('; ') + ';';
    shadow.appendChild(el);
    appendHost(host);
    toastHost = host;
    toastEl = el;
    return el;
  }

  function showToast(message) {
    const el = ensureToast();
    el.textContent = message;
    setHostStyle(toastHost, 'display', 'block');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastTimer = 0;
      if (toastHost) setHostStyle(toastHost, 'display', 'none');
    }, 1500);
  }

  // --------------------------------------------------------------------------
  // Replacing text in editable targets
  // --------------------------------------------------------------------------

  // Same strategy as the original input path (Nt / Pt / Ft / It):
  // document.execCommand('insertText') is the only programmatic edit that lands
  // on the browser's native undo stack, so try it first with the selection
  // exactly on [start, end]. When it is unavailable, fall back to
  // setRangeText(newText, start, end, 'select') and emit the input event by hand.
  function replaceInputSelection(el, start, end, text) {
    const oldValue = el.value;
    if (start < 0 || end > oldValue.length || end <= start) return false;
    let canExec = false;
    try {
      if (deepActiveElement() !== el) el.focus({ preventScroll: true });
      if (el.selectionStart !== start || el.selectionEnd !== end) el.setSelectionRange(start, end);
      canExec = el.selectionStart === start && el.selectionEnd === end;
    } catch (_err) {
      canExec = false;
    }
    let done = false;
    if (canExec) {
      try {
        done = document.execCommand('insertText', false, text) === true && el.value !== oldValue;
      } catch (_err) {
        done = false;
      }
    }
    if (!done) {
      try {
        el.setRangeText(text, start, end, 'select');
      } catch (_err) {
        return false;
      }
      // Let React-style value trackers and framework listeners notice (original Ft).
      if (el._valueTracker && typeof el._valueTracker.setValue === 'function') {
        try {
          el._valueTracker.setValue(oldValue);
        } catch (_err) { /* ignore */ }
      }
      el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    }
    el.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    try {
      el.setSelectionRange(start, start + text.length);
    } catch (_err) { /* ignore */ }
    return true;
  }

  function replaceEditableSelection(snap, convert) {
    // A click on the toolbar may have collapsed the selection; the range from
    // when the toolbar appeared still points at the same text.
    const sel = window.getSelection();
    const range = sel && sel.rangeCount > 0 && !sel.isCollapsed ? sel.getRangeAt(0) : snap.range;
    if (!range || !range.startContainer.isConnected) return false;
    const slate = snap.root.closest('[contenteditable="true"][data-slate-editor="true"]');
    const converted = richText.process(range, convert, { undoable: !slate });
    if (slate) {
      slate.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, cancelable: true, data: converted, inputType: 'insertText' }));
    }
    return true;
  }

  async function runAction(actionId, snap) {
    const action = ACTIONS[actionId];
    if (!action || !snap) return;
    if (snap.kind === 'editable' && replaceEditableSelection(snap, converter(actionId))) {
      if (toolbarVisible) scheduleToolbar(40);
      return;
    }
    const converted = convertText(actionId, snap.text);
    if (snap.kind === 'input') {
      if (converted === snap.text) return;
      if (!snap.el || !snap.el.isConnected) return;
      replaceInputSelection(snap.el, snap.start, snap.end, converted);
    } else {
      await copyAndToast(converted, action.label);
    }
    if (toolbarVisible) scheduleToolbar(40);
  }

  // --------------------------------------------------------------------------
  // Keyboard shortcuts: Alt+Shift+1..9, 0 (physical digit row, layout-safe)
  // --------------------------------------------------------------------------

  function isPasswordContext(target) {
    if (isPasswordField(deepActiveElement())) return true;
    let el = target && target.nodeType === 1 ? target : null;
    for (let i = 0; i < 20 && el; i++) {
      if (isPasswordField(el)) return true;
      if (el.parentElement) {
        el = el.parentElement;
      } else {
        const root = typeof el.getRootNode === 'function' ? el.getRootNode() : null;
        el = root && root.host ? root.host : null;
      }
    }
    return false;
  }

  function onKeydown(e) {
    if (!settings.enabled) return;
    if (menu && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      hideToolbar();
      return;
    }
    if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return;
    if (e.isComposing || e.keyCode === 229) return;
    if (e.code === 'Comma' && !e.repeat && !isPasswordContext(e.target)) {
      e.preventDefault();
      e.stopPropagation();
      if (menu) hideToolbar();
      else openMenu();
      return;
    }
    if (!isOn()) return;
    let actionId = DIGIT_ACTIONS[e.code];
    if (!actionId && /^[0-9]$/.test(String(e.key || ''))) actionId = DIGIT_ACTIONS['Digit' + e.key];
    if (!actionId) return;
    if (isPasswordContext(e.target)) return;
    const snap = readSelection();
    if (!snap) return; // no non-collapsed selection: leave the key combo alone
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    runAction(actionId, snap).catch((err) => console.warn('[convert-case]', err));
  }

  // --------------------------------------------------------------------------
  // Floating mini toolbar (lower, UPPER, Title, snake)
  // --------------------------------------------------------------------------

  function makeButton(text, title) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = text;
    btn.title = title;
    btn.style.cssText = [
      'appearance: none',
      '-webkit-appearance: none',
      'margin: 0',
      'padding: 5px 8px',
      'border: 0',
      'border-radius: 5px',
      'background: transparent',
      'color: #f9fafb',
      'font: inherit',
      'line-height: 1',
      'text-align: left',
      'cursor: pointer',
      'white-space: nowrap',
      'user-select: none',
      '-webkit-user-select: none',
    ].join('; ') + ';';
    btn.addEventListener('pointerenter', () => { btn.style.background = 'rgba(255, 255, 255, 0.16)'; });
    btn.addEventListener('pointerleave', () => { btn.style.background = 'transparent'; });
    return btn;
  }

  function makeActionButton(id, text) {
    const { label, digit } = ACTIONS[id];
    const btn = makeButton(text, digit ? `${label} (Alt+Shift+${digit})` : label);
    btn.dataset.action = id;
    btn.addEventListener('click', onToolbarClick);
    return btn;
  }

  function ensureToolbar() {
    if (toolbarHost && toolbarHost.isConnected) return toolbarHost;
    const host = createHost(TOOLBAR_HOST_ID);
    setHostStyle(host, 'left', '0');
    setHostStyle(host, 'top', '0');
    setHostStyle(host, 'pointer-events', 'auto');
    const shadow = host.attachShadow({ mode: 'open' });
    const bar = document.createElement('div');
    bar.style.cssText = [
      'display: flex',
      'align-items: center',
      'gap: 2px',
      'box-sizing: border-box',
      'padding: 4px',
      'margin: 0',
      'border-radius: 8px',
      'background: #111827',
      'box-shadow: 0 4px 16px rgba(0, 0, 0, 0.28)',
      'font: 500 12px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
      'white-space: nowrap',
      'user-select: none',
      '-webkit-user-select: none',
    ].join('; ') + ';';
    for (const id of TOOLBAR_ACTIONS) {
      const btn = makeActionButton(id, ACTIONS[id].button);
      bar.appendChild(btn);
    }
    const more = makeButton('⋯', 'All cases and settings (Alt+Shift+,)');
    more.setAttribute('aria-label', 'All cases and settings');
    more.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (menu) closeMenu();
      else openMenu();
    });
    bar.appendChild(more);
    shadow.appendChild(bar);
    // Never let a toolbar press move focus or collapse the page selection. A
    // <select> does not open without its own mousedown.
    host.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      if (!e.composedPath().some((node) => node.tagName === 'SELECT')) e.preventDefault();
    });
    appendHost(host);
    toolbarHost = host;
    return host;
  }

  function onToolbarClick(e) {
    e.preventDefault();
    e.stopPropagation();
    const btn = e.currentTarget;
    const actionId = btn && btn.dataset ? btn.dataset.action : '';
    if (!actionId) return;
    if (!isOn()) {
      hideToolbar();
      return;
    }
    const live = readSelection();
    const snap = live || toolbarSnap;
    if (!snap) {
      hideToolbar();
      return;
    }
    closeMenu();
    runAction(actionId, snap).catch((err) => console.warn('[convert-case]', err));
  }

  // --------------------------------------------------------------------------
  // Menu: every conversion of the extension, and the settings
  // --------------------------------------------------------------------------

  const LANGUAGES = { auto: 'same as Safari', nl: 'Nederlands', en: 'English', de: 'Deutsch', fr: 'Français', es: 'Español', it: 'Italiano', el: 'Ελληνικά', sl: 'Slovenščina', tr: 'Türkçe' };

  function makeCheckbox(text, checked, onChange) {
    const row = document.createElement('label');
    row.style.cssText = 'display: flex; align-items: center; gap: 8px; padding: 5px 8px; cursor: pointer;';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = checked;
    box.style.cssText = 'margin: 0;';
    box.addEventListener('change', () => onChange(box.checked));
    row.append(box, text);
    return row;
  }

  function buildMenu(hasSelection) {
    const element = document.createElement('div');
    element.setAttribute('role', 'dialog');
    element.setAttribute('aria-label', 'Convert Case');
    element.style.cssText = [
      'box-sizing: border-box',
      'width: 264px',
      'max-width: calc(100vw - 16px)',
      'max-height: calc(100vh - 60px)',
      'overflow: auto',
      'margin: 4px 0 0',
      'padding: 6px',
      'border-radius: 8px',
      'background: #111827',
      'color: #f9fafb',
      'color-scheme: dark',
      'box-shadow: 0 4px 16px rgba(0, 0, 0, 0.28)',
      'font: 500 12px/1.3 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    ].join('; ') + ';';
    if (hasSelection) {
      const grid = document.createElement('div');
      grid.style.cssText = 'display: grid; grid-template-columns: 1fr 1fr; margin-bottom: 6px; padding-bottom: 6px; border-bottom: 1px solid rgba(255, 255, 255, 0.16);';
      grid.append(...Object.keys(ACTIONS).filter((id) => !ACTIONS[id].button).map((id) => makeActionButton(id, ACTIONS[id].label)));
      element.append(grid);
    }

    const language = document.createElement('select');
    language.style.cssText = 'margin-left: auto; font: inherit;';
    const known = settings.language in LANGUAGES ? LANGUAGES : { ...LANGUAGES, [settings.language]: settings.language };
    language.append(...Object.entries(known).map(([value, name]) => new Option(name, value)));
    language.value = settings.language;
    language.addEventListener('change', () => {
      const chosen = language.value;
      saveSettings(() => ({ language: chosen }));
    });
    const languageRow = document.createElement('label');
    languageRow.style.cssText = 'display: flex; align-items: center; gap: 8px; padding: 5px 8px;';
    languageRow.append('Language of the text', language);

    const site = location.hostname;
    element.append(
      makeCheckbox('Show this toolbar when I select text', settings.toolbar, (toolbar) => saveSettings(() => ({ toolbar }))),
      makeCheckbox('Keep names like iPhone as they are', settings.properNouns, (properNouns) => saveSettings(() => ({ properNouns }))),
      languageRow,
      makeCheckbox(`Off on ${site}`, settings.offSites.includes(site), (off) => {
        saveSettings(() => {
          const others = settings.offSites.filter((other) => other !== site);
          return { offSites: off ? [...others, site] : others };
        });
      })
    );
    return element;
  }

  function openMenu() {
    const snap = isOn() ? readSelection() : null;
    const host = ensureToolbar();
    if (snap) toolbarSnap = snap;
    menu = buildMenu(Boolean(toolbarSnap));
    host.shadowRoot.append(menu);
    if (!toolbarVisible) {
      toolbarVisible = true;
      host.shadowRoot.firstElementChild.style.display = snap ? 'flex' : 'none';
      setHostStyle(host, 'display', 'block');
    }
    placeToolbar(toolbarSnap && getAnchor(toolbarSnap));
  }

  function closeMenu() {
    if (!menu) return;
    menu.remove();
    menu = null;
    toolbarHost.shadowRoot.firstElementChild.style.display = 'flex';
  }

  function getAnchor(snap) {
    if (snap.el && (snap.kind === 'input' || snap.kind === 'copy')) {
      return { rect: snap.el.getBoundingClientRect(), align: 'left' };
    }
    if (snap.range) return { rect: snap.range.getBoundingClientRect(), align: 'center' };
    return null;
  }

  // Without an anchor (menu opened without a selection) it goes to the bottom, in the middle.
  function placeToolbar(anchor) {
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    const { width, height } = toolbarHost.getBoundingClientRect();
    const rect = anchor ? anchor.rect : { left: vw / 2, width: 0, top: vh - 16, bottom: vh - 16 };
    const margin = 8;
    let left = anchor && anchor.align === 'left' ? rect.left + 4 : rect.left + rect.width / 2 - width / 2;
    left = Math.max(margin, Math.min(left, vw - width - margin));
    let top = rect.top - height - 8;
    if (top < margin) top = rect.bottom + 8;
    top = Math.max(margin, Math.min(top, vh - height - margin));
    setHostStyle(toolbarHost, 'left', `${Math.round(left)}px`);
    setHostStyle(toolbarHost, 'top', `${Math.round(top)}px`);
  }

  function updateToolbar() {
    toolbarTimer = 0;
    if (menu) return;
    if (!isOn() || !settings.toolbar) {
      hideToolbar();
      return;
    }
    const snap = readSelection();
    if (!snap) {
      hideToolbar();
      return;
    }
    const anchor = getAnchor(snap);
    const rect = anchor && anchor.rect;
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    if (
      !rect ||
      (rect.width === 0 && rect.height === 0) ||
      rect.bottom < 0 ||
      rect.top > vh ||
      rect.right < 0 ||
      rect.left > vw
    ) {
      hideToolbar();
      return;
    }
    const host = ensureToolbar();
    toolbarSnap = snap;
    toolbarVisible = true;
    setHostStyle(host, 'display', 'block');
    placeToolbar(anchor);
  }

  function hideToolbar() {
    if (toolbarTimer) {
      clearTimeout(toolbarTimer);
      toolbarTimer = 0;
    }
    closeMenu();
    toolbarSnap = null;
    toolbarVisible = false;
    if (toolbarHost) setHostStyle(toolbarHost, 'display', 'none');
  }

  function scheduleToolbar(delay = 150) {
    if (menu) return;
    if (!isOn() || !settings.toolbar) {
      hideToolbar();
      return;
    }
    if (toolbarTimer) clearTimeout(toolbarTimer);
    toolbarTimer = setTimeout(updateToolbar, delay);
  }

  function hasLikelySelection() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && !sel.isCollapsed) return true;
    const active = deepActiveElement();
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
      try {
        return active.selectionStart !== active.selectionEnd;
      } catch (_err) {
        return false;
      }
    }
    return false;
  }

  function onSelectionChange() {
    if (!isOn() || !settings.toolbar) return;
    // While the toolbar is hidden, only bother when a selection actually exists
    // (keeps typing in inputs/editors at zero timers).
    if (toolbarVisible || hasLikelySelection()) scheduleToolbar(150);
  }

  function isEventInToolbar(e) {
    if (!toolbarHost) return false;
    if (typeof e.composedPath === 'function' && e.composedPath().includes(toolbarHost)) return true;
    return !!(e.target && (e.target === toolbarHost || toolbarHost.contains(e.target)));
  }

  function isSelectionKey(e) {
    switch (e.key) {
      case 'Shift':
      case 'ArrowLeft':
      case 'ArrowRight':
      case 'ArrowUp':
      case 'ArrowDown':
      case 'Home':
      case 'End':
      case 'PageUp':
      case 'PageDown':
        return true;
      default:
        return !!(e.altKey && e.shiftKey); // our own Alt+Shift+digit shortcuts
    }
  }

  // --------------------------------------------------------------------------
  // Boot
  // --------------------------------------------------------------------------

  function registerListeners() {
    window.addEventListener('keydown', onKeydown, true);

    document.addEventListener('selectionchange', onSelectionChange);
    document.addEventListener('mouseup', (e) => {
      if (!isEventInToolbar(e)) scheduleToolbar(60);
    }, true);
    document.addEventListener('keyup', (e) => {
      if (isSelectionKey(e)) scheduleToolbar(60);
    }, true);
    document.addEventListener('mousedown', (e) => {
      if (!isEventInToolbar(e)) hideToolbar();
    }, true);
    window.addEventListener('scroll', hideToolbar, { capture: true, passive: true });
    window.addEventListener('resize', hideToolbar, { passive: true });
    window.addEventListener('blur', hideToolbar);
    // The menu in another tab may have changed the settings.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) loadSettings();
    });
  }

  async function init() {
    registerListeners();
    await loadSettings();
    if (isOn() && settings.toolbar) scheduleToolbar(0);
    else hideToolbar();
  }

  init().catch((err) => console.warn('[convert-case] init failed:', err));

})();
