// Upazilas (and city thanas) of every district. Upazila names: github.com/nuhil/bangladesh-geocode (MIT).
const LIST = {
  'ঢাকা': 'আদাবর|Adabor,উত্তরখান|Uttar Khan,উত্তরা পূর্ব|Uttara East,উত্তরা পশ্চিম|Uttara West,ওয়ারী|Wari,কদমতলী|Kadamtali,কলাবাগান|Kalabagan,কাফরুল|Kafrul,কামরাঙ্গীরচর|Kamrangirchar,ক্যান্টনমেন্ট|Cantonment,কোতোয়ালী|Kotwali,খিলক্ষেত|Khilkhet,খিলগাঁও|Khilgaon,গুলশান|Gulshan,গেন্ডারিয়া|Gendaria,চকবাজার|Chawkbazar,ডেমরা|Demra,তুরাগ|Turag,তেজগাঁও|Tejgaon,তেজগাঁও শিল্পাঞ্চল|Tejgaon Industrial Area,দক্ষিণখান|Dakshinkhan,দারুস সালাম|Darus Salam,ধানমন্ডি|Dhanmondi,নিউমার্কেট|New Market,পল্টন|Paltan,পল্লবী|Pallabi,বংশাল|Bangshal,বনানী|Banani,বাড্ডা|Badda,বিমানবন্দর|Airport,ভাটারা|Vatara,ভাষানটেক|Bhashantek,মতিঝিল|Motijheel,মিরপুর|Mirpur,মুগদা|Mugda,মোহাম্মদপুর|Mohammadpur,যাত্রাবাড়ী|Jatrabari,রমনা|Ramna,রামপুরা|Rampura,রূপনগর|Rupnagar,লালবাগ|Lalbagh,শাহআলী|Shah Ali,শাহজাহানপুর|Shahjahanpur,শাহবাগ|Shahbag,শেরেবাংলা নগর|Sher-e-Bangla Nagar,শ্যামপুর|Shyampur,সবুজবাগ|Sabujbagh,সূত্রাপুর|Sutrapur,হাজারীবাগ|Hazaribagh,হাতিরঝিল|Hatirjheel,সাভার|Savar,ধামরাই|Dhamrai,কেরাণীগঞ্জ|Keraniganj,নবাবগঞ্জ|Nawabganj,দোহার|Dohar',
  'গাজীপুর': 'টঙ্গী পূর্ব|Tongi East,টঙ্গী পশ্চিম|Tongi West,গাছা|Gacha,পূবাইল|Pubail,বাসন|Basan,কোনাবাড়ী|Konabari,কাশিমপুর|Kashimpur,কালীগঞ্জ|Kaliganj,কালিয়াকৈর|Kaliakair,কাপাসিয়া|Kapasia,গাজীপুর সদর|Gazipur Sadar,শ্রীপুর|Sreepur',
  'নারায়ণগঞ্জ': 'আড়াইহাজার|Araihazar,বন্দর|Bandar,নারায়নগঞ্জ সদর|Narayanganj Sadar,রূপগঞ্জ|Rupganj,সোনারগাঁ|Sonargaon',
  'নরসিংদী': 'বেলাবো|Belabo,মনোহরদী|Manohardi,নরসিংদী সদর|Narsingdi Sadar,পলাশ|Palash,রায়পুরা|Raipura,শিবপুর|Shibpur',
  'মানিকগঞ্জ': 'হরিরামপুর|Harirampur,সাটুরিয়া|Saturia,মানিকগঞ্জ সদর|Manikganj Sadar,ঘিওর|Ghior,শিবালয়|Shibalay,দৌলতপুর|Daulatpur,সিংগাইর|Singair',
  'মুন্সিগঞ্জ': 'মুন্সিগঞ্জ সদর|Munshiganj Sadar,শ্রীনগর|Sreenagar,সিরাজদিখান|Sirajdikhan,লৌহজং|Louhajang,গজারিয়া|Gazaria,টংগীবাড়ি|Tongibari',
  'কিশোরগঞ্জ': 'ইটনা|Itna,কটিয়াদী|Katiadi,ভৈরব|Bhairab,তাড়াইল|Tarail,হোসেনপুর|Hossainpur,পাকুন্দিয়া|Pakundia,কুলিয়ারচর|Kuliarchar,কিশোরগঞ্জ সদর|Kishoreganj Sadar,করিমগঞ্জ|Karimganj,বাজিতপুর|Bajitpur,অষ্টগ্রাম|Austagram,মিঠামইন|Mithamain,নিকলী|Nikli',
  'টাঙ্গাইল': 'বাসাইল|Basail,ভুয়াপুর|Bhuanpur,দেলদুয়ার|Delduar,ঘাটাইল|Ghatail,গোপালপুর|Gopalpur,মধুপুর|Madhupur,মির্জাপুর|Mirzapur,নাগরপুর|Nagarpur,সখিপুর|Sakhipur,টাঙ্গাইল সদর|Tangail Sadar,কালিহাতী|Kalihati,ধনবাড়ী|Dhanbari',
  'ফরিদপুর': 'ফরিদপুর সদর|Faridpur Sadar,আলফাডাঙ্গা|Alfadanga,বোয়ালমারী|Boalmari,সদরপুর|Sadarpur,নগরকান্দা|Nagarkanda,ভাঙ্গা|Bhanga,চরভদ্রাসন|Char Bhadrasan,মধুখালী|Madhukhali,সালথা|Saltha',
  'গোপালগঞ্জ': 'গোপালগঞ্জ সদর|Gopalganj Sadar,কাশিয়ানী|Kashiani,টুংগীপাড়া|Tungipara,কোটালীপাড়া|Kotalipara,মুকসুদপুর|Muksudpur',
  'মাদারীপুর': 'মাদারীপুর সদর|Madaripur Sadar,শিবচর|Shibchar,কালকিনি|Kalkini,রাজৈর|Rajoir,ডাসার|Dasar',
  'রাজবাড়ী': 'রাজবাড়ী সদর|Rajbari Sadar,গোয়ালন্দ|Goalanda,পাংশা|Pangsha,বালিয়াকান্দি|Baliakandi,কালুখালী|Kalukhali',
  'শরীয়তপুর': 'শরিয়তপুর সদর|Shariatpur Sadar,নড়িয়া|Naria,জাজিরা|Zajira,গোসাইরহাট|Gosairhat,ভেদরগঞ্জ|Bhedarganj,ডামুড্যা|Damudya',
  'চট্টগ্রাম': 'কোতোয়ালী|Kotwali,পাঁচলাইশ|Panchlaish,চান্দগাঁও|Chandgaon,বায়েজিদ বোস্তামী|Bayezid Bostami,খুলশী|Khulshi,পাহাড়তলী|Pahartali,আকবর শাহ|Akbar Shah,হালিশহর|Halishahar,ডবলমুরিং|Double Mooring,বন্দর|Bandar,পতেঙ্গা|Patenga,ইপিজেড|EPZ,বাকলিয়া|Bakalia,চকবাজার|Chawkbazar,সদরঘাট|Sadarghat,রাঙ্গুনিয়া|Rangunia,সীতাকুন্ড|Sitakunda,মীরসরাই|Mirsarai,পটিয়া|Patiya,সন্দ্বীপ|Sandwip,বাঁশখালী|Banshkhali,বোয়ালখালী|Boalkhali,আনোয়ারা|Anwara,চন্দনাইশ|Chandanaish,সাতকানিয়া|Satkania,লোহাগাড়া|Lohagara,হাটহাজারী|Hathazari,ফটিকছড়ি|Fatikchhari,রাউজান|Raozan,কর্ণফুলী|Karnaphuli',
  'কক্সবাজার': 'কক্সবাজার সদর|Coxs Bazar Sadar,চকরিয়া|Chakaria,কুতুবদিয়া|Kutubdia,উখিয়া|Ukhia,মহেশখালী|Maheshkhali,পেকুয়া|Pekua,রামু|Ramu,টেকনাফ|Teknaf,ঈদগাঁও|Eidgaon',
  'কুমিল্লা': 'দেবিদ্বার|Debidwar,বরুড়া|Barura,ব্রাহ্মণপাড়া|Brahmanpara,চান্দিনা|Chandina,চৌদ্দগ্রাম|Chauddagram,দাউদকান্দি|Daudkandi,হোমনা|Homna,লাকসাম|Laksam,মুরাদনগর|Muradnagar,নাঙ্গলকোট|Nangalkot,কুমিল্লা আদর্শ সদর|Adarsha Sadar,মেঘনা|Meghna,মনোহরগঞ্জ|Manoharganj,সদর দক্ষিণ|Sadar Dakkhin,তিতাস|Titas,বুড়িচং|Burichang,লালমাই|Lalmai',
  'ব্রাহ্মণবাড়িয়া': 'ব্রাহ্মণবাড়িয়া সদর|Brahmanbaria Sadar,কসবা|Kasba,নাসিরনগর|Nasirnagar,সরাইল|Sarail,আশুগঞ্জ|Ashuganj,আখাউড়া|Akhaura,নবীনগর|Nabinagar,বাঞ্ছারামপুর|Banchharampur,বিজয়নগর|Bijoynagar',
  'চাঁদপুর': 'হাইমচর|Haimchar,কচুয়া|Kachua,শাহরাস্তি|Shahrasti,চাঁদপুর সদর|Chandpur Sadar,মতলব দক্ষিণ|Matlab Dakkhin,হাজীগঞ্জ|Hajiganj,মতলব উত্তর|Matlab Uttar,ফরিদগঞ্জ|Faridganj',
  'নোয়াখালী': 'নোয়াখালী সদর|Noakhali Sadar,কোম্পানীগঞ্জ|Companiganj,বেগমগঞ্জ|Begumganj,হাতিয়া|Hatiya,সুবর্ণচর|Subarnachar,কবিরহাট|Kabirhat,সেনবাগ|Senbag,চাটখিল|Chatkhil,সোনাইমুড়ী|Sonaimuri',
  'ফেনী': 'ছাগলনাইয়া|Chhagalnaiya,ফেনী সদর|Feni Sadar,সোনাগাজী|Sonagazi,ফুলগাজী|Fulgazi,পরশুরাম|Parashuram,দাগনভূঞা|Daganbhuiyan',
  'লক্ষ্মীপুর': 'লক্ষ্মীপুর সদর|Lakshmipur Sadar,কমলনগর|Kamalnagar,রায়পুর|Raipur,রামগতি|Ramgati,রামগঞ্জ|Ramganj',
  'বান্দরবান': 'বান্দরবান সদর|Bandarban Sadar,আলীকদম|Alikadam,নাইক্ষ্যংছড়ি|Naikkhongchhari,রোয়াংছড়ি|Rowangchhari,লামা|Lama,রুমা|Ruma,থানচি|Thanchi',
  'রাঙামাটি': 'রাঙ্গামাটি সদর|Rangamati Sadar,কাপ্তাই|Kaptai,কাউখালী|Kawkhali,বাঘাইছড়ি|Baghaichhari,বরকল|Barkal,লংগদু|Langadu,রাজস্থলী|Rajasthali,বিলাইছড়ি|Belaichhari,জুরাছড়ি|Jurachhari,নানিয়ারচর|Naniarchar',
  'খাগড়াছড়ি': 'খাগড়াছড়ি সদর|Khagrachhari Sadar,দিঘীনালা|Dighinala,পানছড়ি|Panchhari,লক্ষীছড়ি|Lakkhichhari,মহালছড়ি|Mahalchhari,মানিকছড়ি|Manikchhari,রামগড়|Ramgarh,মাটিরাঙ্গা|Matiranga,গুইমারা|Guimara',
  'রাজশাহী': 'বোয়ালিয়া|Boalia,রাজপাড়া|Rajpara,মতিহার|Motihar,শাহ মখদুম|Shah Makhdum,চন্দ্রিমা|Chandrima,কাশিয়াডাঙ্গা|Kashiadanga,কাটাখালী|Katakhali,বেলপুকুর|Belpukur,বিমানবন্দর|Airport,কর্ণহার|Karnahar,দামকুড়া|Damkura,পবা|Paba,দুর্গাপুর|Durgapur,মোহনপুর|Mohanpur,চারঘাট|Charghat,পুঠিয়া|Puthia,বাঘা|Bagha,গোদাগাড়ী|Godagari,তানোর|Tanore,বাগমারা|Bagmara',
  'বগুড়া': 'কাহালু|Kahaloo,বগুড়া সদর|Bogura Sadar,সারিয়াকান্দি|Sariakandi,শাজাহানপুর|Shajahanpur,দুপচাচিঁয়া|Dupchachia,আদমদিঘি|Adamdighi,নন্দিগ্রাম|Nandigram,সোনাতলা|Sonatala,ধুনট|Dhunat,গাবতলী|Gabtali,শেরপুর|Sherpur,শিবগঞ্জ|Shibganj',
  'পাবনা': 'সুজানগর|Sujanagar,ঈশ্বরদী|Ishwardi,ভাঙ্গুড়া|Bhangura,পাবনা সদর|Pabna Sadar,বেড়া|Bera,আটঘরিয়া|Atgharia,চাটমোহর|Chatmohar,সাঁথিয়া|Santhia,ফরিদপুর|Faridpur',
  'সিরাজগঞ্জ': 'বেলকুচি|Belkuchi,চৌহালি|Chouhali,কামারখন্দ|Kamarkhanda,কাজীপুর|Kazipur,রায়গঞ্জ|Rayganj,শাহজাদপুর|Shahjadpur,সিরাজগঞ্জ সদর|Sirajganj Sadar,তাড়াশ|Tarash,উল্লাপাড়া|Ullapara',
  'নাটোর': 'নাটোর সদর|Natore Sadar,সিংড়া|Singra,বড়াইগ্রাম|Baraigram,বাগাতিপাড়া|Bagatipara,লালপুর|Lalpur,গুরুদাসপুর|Gurudaspur,নলডাঙ্গা|Naldanga',
  'নওগাঁ': 'মহাদেবপুর|Mahadebpur,বদলগাছী|Badalgachhi,পত্নিতলা|Patnitala,ধামইরহাট|Dhamoirhat,নিয়ামতপুর|Niamatpur,মান্দা|Manda,আত্রাই|Atrai,রাণীনগর|Raninagar,নওগাঁ সদর|Naogaon Sadar,পোরশা|Porsha,সাপাহার|Sapahar',
  'চাঁপাইনবাবগঞ্জ': 'চাঁপাইনবাবগঞ্জ সদর|Chapainawabganj Sadar,গোমস্তাপুর|Gomastapur,নাচোল|Nachole,ভোলাহাট|Bholahat,শিবগঞ্জ|Shibganj',
  'জয়পুরহাট': 'আক্কেলপুর|Akkelpur,কালাই|Kalai,ক্ষেতলাল|Khetlal,পাঁচবিবি|Panchbibi,জয়পুরহাট সদর|Joypurhat Sadar',
  'খুলনা': 'খুলনা সদর|Khulna Sadar,সোনাডাঙ্গা|Sonadanga,খালিশপুর|Khalishpur,দৌলতপুর|Daulatpur,খান জাহান আলী|Khan Jahan Ali,হরিণটানা|Harintana,লবণচরা|Labanchara,আড়ংঘাটা|Aranghata,পাইকগাছা|Paikgachha,ফুলতলা|Phultala,দিঘলিয়া|Dighalia,রূপসা|Rupsa,তেরখাদা|Terokhada,ডুমুরিয়া|Dumuria,বটিয়াঘাটা|Batiaghata,দাকোপ|Dacope,কয়রা|Koyra',
  'যশোর': 'মণিরামপুর|Manirampur,অভয়নগর|Abhaynagar,বাঘারপাড়া|Bagharpara,চৌগাছা|Chaugachha,ঝিকরগাছা|Jhikargachha,কেশবপুর|Keshabpur,যশোর সদর|Jashore Sadar,শার্শা|Sharsha',
  'সাতক্ষীরা': 'আশাশুনি|Ashashuni,দেবহাটা|Debhata,কলারোয়া|Kalaroa,সাতক্ষীরা সদর|Satkhira Sadar,শ্যামনগর|Shyamnagar,তালা|Tala,কালিগঞ্জ|Kaliganj',
  'বাগেরহাট': 'ফকিরহাট|Fakirhat,বাগেরহাট সদর|Bagerhat Sadar,মোল্লাহাট|Mollahat,শরণখোলা|Sharankhola,রামপাল|Rampal,মোড়েলগঞ্জ|Morelganj,কচুয়া|Kachua,মোংলা|Mongla,চিতলমারী|Chitalmari',
  'কুষ্টিয়া': 'কুষ্টিয়া সদর|Kushtia Sadar,কুমারখালী|Kumarkhali,খোকসা|Khoksa,মিরপুর|Mirpur,দৌলতপুর|Daulatpur,ভেড়ামারা|Bheramara',
  'চুয়াডাঙ্গা': 'চুয়াডাঙ্গা সদর|Chuadanga Sadar,আলমডাঙ্গা|Alamdanga,দামুড়হুদা|Damurhuda,জীবননগর|Jibannagar',
  'মেহেরপুর': 'মুজিবনগর|Mujibnagar,মেহেরপুর সদর|Meherpur Sadar,গাংনী|Gangni',
  'ঝিনাইদহ': 'ঝিনাইদহ সদর|Jhenaidah Sadar,শৈলকুপা|Shailkupa,হরিণাকুন্ডু|Harinakundu,কালীগঞ্জ|Kaliganj,কোটচাঁদপুর|Kotchandpur,মহেশপুর|Maheshpur',
  'নড়াইল': 'নড়াইল সদর|Narail Sadar,লোহাগড়া|Lohagara,কালিয়া|Kalia',
  'মাগুরা': 'শালিখা|Shalikha,শ্রীপুর|Sreepur,মাগুরা সদর|Magura Sadar,মহম্মদপুর|Mohammadpur',
  'বরিশাল': 'কোতোয়ালী|Kotwali,কাউনিয়া|Kawnia,বন্দর|Bandar,বিমানবন্দর|Airport,বরিশাল সদর|Barishal Sadar (Kotwali),বাকেরগঞ্জ|Bakerganj,বাবুগঞ্জ|Babuganj,উজিরপুর|Ujirpur,বানারীপাড়া|Banaripara,গৌরনদী|Gaurnadi,আগৈলঝাড়া|Agailjhara,মেহেন্দিগঞ্জ|Mehendiganj,মুলাদী|Muladi,হিজলা|Hijla',
  'ভোলা': 'ভোলা সদর|Bhola Sadar,বোরহান উদ্দিন|Borhanuddin,চরফ্যাশন|Charfasson,দৌলতখান|Daulatkhan,মনপুরা|Monpura,তজুমদ্দিন|Tazumuddin,লালমোহন|Lalmohan',
  'পটুয়াখালী': 'বাউফল|Bauphal,পটুয়াখালী সদর|Patuakhali Sadar,দুমকি|Dumki,দশমিনা|Dashmina,কলাপাড়া|Kalapara,মির্জাগঞ্জ|Mirzaganj,গলাচিপা|Galachipa,রাঙ্গাবালী|Rangabali',
  'পিরোজপুর': 'পিরোজপুর সদর|Pirojpur Sadar,নাজিরপুর|Nazirpur,কাউখালী|Kawkhali,ইন্দুরকানী|Indurkani,ভান্ডারিয়া|Bhandaria,মঠবাড়ীয়া|Mathbaria,নেছারাবাদ|Nesarabad (Swarupkathi)',
  'ঝালকাঠি': 'ঝালকাঠি সদর|Jhalokathi Sadar,কাঠালিয়া|Kanthalia,নলছিটি|Nalchhity,রাজাপুর|Rajapur',
  'বরগুনা': 'আমতলী|Amtali,বরগুনা সদর|Barguna Sadar,বেতাগী|Betagi,বামনা|Bamna,পাথরঘাটা|Patharghata,তালতলি|Taltali',
  'সিলেট': 'কোতোয়ালী|Kotwali,জালালাবাদ|Jalalabad,বিমানবন্দর|Airport,শাহপরান|Shah Paran,মোগলাবাজার|Moglabazar,বালাগঞ্জ|Balaganj,বিয়ানীবাজার|Beanibazar,বিশ্বনাথ|Bishwanath,কোম্পানীগঞ্জ|Companiganj,ফেঞ্চুগঞ্জ|Fenchuganj,গোলাপগঞ্জ|Golapganj,গোয়াইনঘাট|Gowainghat,জৈন্তাপুর|Jaintapur,কানাইঘাট|Kanaighat,সিলেট সদর|Sylhet Sadar,জকিগঞ্জ|Zakiganj,দক্ষিণ সুরমা|Dakkhin Surma,ওসমানী নগর|Osmaninagar',
  'মৌলভীবাজার': 'বড়লেখা|Baralekha,কমলগঞ্জ|Kamalganj,কুলাউড়া|Kulaura,মৌলভীবাজার সদর|Moulvibazar Sadar,রাজনগর|Rajnagar,শ্রীমঙ্গল|Sreemangal,জুড়ী|Juri',
  'হবিগঞ্জ': 'নবীগঞ্জ|Nabiganj,বাহুবল|Bahubal,আজমিরীগঞ্জ|Ajmiriganj,বানিয়াচং|Baniachong,লাখাই|Lakhai,চুনারুঘাট|Chunarughat,হবিগঞ্জ সদর|Habiganj Sadar,মাধবপুর|Madhabpur,শায়েস্তাগঞ্জ|Shayestaganj',
  'সুনামগঞ্জ': 'সুনামগঞ্জ সদর|Sunamganj Sadar,শান্তিগঞ্জ|Shantiganj,বিশ্বম্ভরপুর|Bishwambharpur,ছাতক|Chhatak,জগন্নাথপুর|Jagannathpur,দোয়ারাবাজার|Dowarabazar,তাহিরপুর|Tahirpur,ধর্মপাশা|Dharmapasha,জামালগঞ্জ|Jamalganj,শাল্লা|Shalla,দিরাই|Derai,মধ্যনগর|Madhyanagar',
  'রংপুর': 'কোতোয়ালী|Kotwali,তাজহাট|Tajhat,মাহিগঞ্জ|Mahiganj,হারাগাছ|Haragach,পরশুরাম|Parshuram,হাজীরহাট|Hazirhat,রংপুর সদর|Rangpur Sadar,গংগাচড়া|Gangachara,তারাগঞ্জ|Taraganj,বদরগঞ্জ|Badarganj,মিঠাপুকুর|Mithapukur,পীরগঞ্জ|Pirganj,কাউনিয়া|Kaunia,পীরগাছা|Pirgachha',
  'দিনাজপুর': 'নবাবগঞ্জ|Nababganj,বীরগঞ্জ|Birganj,ঘোড়াঘাট|Ghoraghat,বিরামপুর|Birampur,পার্বতীপুর|Parbatipur,বোচাগঞ্জ|Bochaganj,কাহারোল|Kaharole,ফুলবাড়ী|Fulbari,দিনাজপুর সদর|Dinajpur Sadar,হাকিমপুর|Hakimpur,খানসামা|Khansama,বিরল|Birol,চিরিরবন্দর|Chirirbandar',
  'গাইবান্ধা': 'সাদুল্লাপুর|Sadullapur,গাইবান্ধা সদর|Gaibandha Sadar,পলাশবাড়ী|Palashbari,সাঘাটা|Saghata,গোবিন্দগঞ্জ|Gobindaganj,সুন্দরগঞ্জ|Sundarganj,ফুলছড়ি|Fulchhari',
  'কুড়িগ্রাম': 'কুড়িগ্রাম সদর|Kurigram Sadar,নাগেশ্বরী|Nageshwari,ভুরুঙ্গামারী|Bhurungamari,ফুলবাড়ী|Phulbari,রাজারহাট|Rajarhat,উলিপুর|Ulipur,চিলমারী|Chilmari,রৌমারী|Roumari,চর রাজিবপুর|Rajibpur',
  'লালমনিরহাট': 'লালমনিরহাট সদর|Lalmonirhat Sadar,কালীগঞ্জ|Kaliganj,হাতীবান্ধা|Hatibandha,পাটগ্রাম|Patgram,আদিতমারী|Aditmari',
  'নীলফামারী': 'সৈয়দপুর|Saidpur,ডোমার|Domar,ডিমলা|Dimla,জলঢাকা|Jaldhaka,কিশোরগঞ্জ|Kishoreganj,নীলফামারী সদর|Nilphamari Sadar',
  'পঞ্চগড়': 'পঞ্চগড় সদর|Panchagarh Sadar,দেবীগঞ্জ|Debiganj,বোদা|Boda,আটোয়ারী|Atowari,তেতুলিয়া|Tentulia',
  'ঠাকুরগাঁও': 'ঠাকুরগাঁও সদর|Thakurgaon Sadar,পীরগঞ্জ|Pirganj,রাণীশংকৈল|Ranishankail,হরিপুর|Haripur,বালিয়াডাঙ্গী|Baliadangi,রূহিয়া|Ruhia,ভূল্লী|Bhulli',
  'ময়মনসিংহ': 'ফুলবাড়ীয়া|Fulbaria,ত্রিশাল|Trishal,ভালুকা|Bhaluka,মুক্তাগাছা|Muktagachha,ময়মনসিংহ সদর|Mymensingh Sadar,ধোবাউড়া|Dhobaura,ফুলপুর|Fulpur,হালুয়াঘাট|Haluaghat,গৌরীপুর|Gouripur,গফরগাঁও|Gafargaon,ঈশ্বরগঞ্জ|Ishwarganj,নান্দাইল|Nandail,তারাকান্দা|Tarakanda',
  'জামালপুর': 'জামালপুর সদর|Jamalpur Sadar,মেলান্দহ|Melandaha,ইসলামপুর|Islampur,দেওয়ানগঞ্জ|Dewanganj,সরিষাবাড়ী|Sarishabari,মাদারগঞ্জ|Madarganj,বকশীগঞ্জ|Bakshiganj',
  'শেরপুর': 'শেরপুর সদর|Sherpur Sadar,নালিতাবাড়ী|Nalitabari,শ্রীবরদী|Sreebardi,নকলা|Nakla,ঝিনাইগাতী|Jhenaigati',
  'নেত্রকোণা': 'বারহাট্টা|Barhatta,দুর্গাপুর|Durgapur,কেন্দুয়া|Kendua,আটপাড়া|Atpara,মদন|Madan,খালিয়াজুরী|Khaliajuri,কলমাকান্দা|Kalmakanda,মোহনগঞ্জ|Mohanganj,পূর্বধলা|Purbadhala,নেত্রকোণা সদর|Netrakona Sadar'
};
// spellings people type, for the address check
export const ENGLISH = {"কুমিল্লা": "Cumilla", "ফেনী": "Feni", "ব্রাহ্মণবাড়িয়া": "Brahmanbaria", "রাঙামাটি": "Rangamati", "নোয়াখালী": "Noakhali", "চাঁদপুর": "Chandpur", "লক্ষ্মীপুর": "Lakshmipur", "চট্টগ্রাম": "Chattogram", "কক্সবাজার": "Cox's Bazar", "খাগড়াছড়ি": "Khagrachhari", "বান্দরবান": "Bandarban", "সিরাজগঞ্জ": "Sirajganj", "পাবনা": "Pabna", "বগুড়া": "Bogura", "রাজশাহী": "Rajshahi", "নাটোর": "Natore", "জয়পুরহাট": "Joypurhat", "চাঁপাইনবাবগঞ্জ": "Chapainababganj", "নওগাঁ": "Naogaon", "যশোর": "Jashore", "সাতক্ষীরা": "Satkhira", "মেহেরপুর": "Meherpur", "নড়াইল": "Narail", "চুয়াডাঙ্গা": "Chuadanga", "কুষ্টিয়া": "Kushtia", "মাগুরা": "Magura", "খুলনা": "Khulna", "বাগেরহাট": "Bagerhat", "ঝিনাইদহ": "Jhenaidah", "ঝালকাঠি": "Jhalokati", "পটুয়াখালী": "Patuakhali", "পিরোজপুর": "Pirojpur", "বরিশাল": "Barishal", "ভোলা": "Bhola", "বরগুনা": "Barguna", "সিলেট": "Sylhet", "মৌলভীবাজার": "Moulvibazar", "হবিগঞ্জ": "Habiganj", "সুনামগঞ্জ": "Sunamganj", "নরসিংদী": "Narsingdi", "গাজীপুর": "Gazipur", "শরীয়তপুর": "Shariatpur", "নারায়ণগঞ্জ": "Narayanganj", "টাঙ্গাইল": "Tangail", "কিশোরগঞ্জ": "Kishoreganj", "মানিকগঞ্জ": "Manikganj", "ঢাকা": "Dhaka", "মুন্সিগঞ্জ": "Munshiganj", "রাজবাড়ী": "Rajbari", "মাদারীপুর": "Madaripur", "গোপালগঞ্জ": "Gopalganj", "ফরিদপুর": "Faridpur", "পঞ্চগড়": "Panchagarh", "দিনাজপুর": "Dinajpur", "লালমনিরহাট": "Lalmonirhat", "নীলফামারী": "Nilphamari", "গাইবান্ধা": "Gaibandha", "ঠাকুরগাঁও": "Thakurgaon", "রংপুর": "Rangpur", "কুড়িগ্রাম": "Kurigram", "শেরপুর": "Sherpur", "ময়মনসিংহ": "Mymensingh", "জামালপুর": "Jamalpur", "নেত্রকোণা": "Netrakona"};
const pairs = (district) => (LIST[district] ? LIST[district].split(',').map((x) => x.split('|')) : []);
export const upazilasOf = (district) => pairs(district).map((x) => x[0]);

export const upazilaName = (district, value) => pairs(district).find((x) => x[0] === value)?.[1] || value || '';
const OTHER = '__other';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const options = (district, value) => `<option value="">${district ? 'Select upazila / thana' : 'Select district first'}</option>`
  + pairs(district).map(([u, en]) => `<option value="${esc(u)}"${u === value ? ' selected' : ''}>${esc(en)}</option>`).join('')
  + (district ? `<option value="${OTHER}"${value && !upazilasOf(district).includes(value) ? ' selected' : ''}>Not in the list</option>` : '');

// a list that follows the district box; "Not in the list" opens a box to type it
export function upazilaField(id, districtId, district = '', value = '', name = id) {
  const typed = value && !upazilasOf(district).includes(value);
  return `<select id="${id}" name="${name}" data-up-of="${districtId}" translate="no">${options(district, value)}</select>`
    + `<input id="${id}Other" placeholder="Write your upazila / thana" maxlength="40" value="${typed ? esc(value) : ''}"${typed ? '' : ' hidden'}>`;
}
export const getUpazila = (id) => {
  const s = document.getElementById(id);
  return s.value === OTHER ? document.getElementById(id + 'Other').value.trim() : s.value;
};
export function setUpazila(id, district, value = '') {
  const s = document.getElementById(id), other = document.getElementById(id + 'Other');
  if (!s) return;
  s.innerHTML = options(district, value);
  other.value = s.value === OTHER ? value : '';
  other.hidden = s.value !== OTHER;
}
globalThis.document?.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset?.upOf) { const o = document.getElementById(t.id + 'Other'); o.hidden = t.value !== OTHER; if (!o.hidden) o.focus(); return; }
  if (t.id) document.querySelectorAll(`select[data-up-of="${t.id}"]`).forEach((s) => setUpazila(s.id, t.value));
});
