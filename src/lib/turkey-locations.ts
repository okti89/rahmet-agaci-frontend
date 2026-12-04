export type DistrictLocation = {
  name: string;
  latitude: number;
  longitude: number;
};

export type CityLocation = {
  name: string;
  latitude: number;
  longitude: number;
  districts: DistrictLocation[];
};

export const TURKEY_CITIES: readonly CityLocation[] = [
  {
    name: "Adana",
    latitude: 37.0,
    longitude: 35.3213,
    districts: [
      { name: "Aladağ", latitude: 37.547, longitude: 35.397 },
      { name: "Ceyhan", latitude: 37.0247, longitude: 35.8175 },
      { name: "Çukurova", latitude: 37.0511, longitude: 35.2564 },
      { name: "Feke", latitude: 37.8156, longitude: 35.9136 },
      { name: "İmamoğlu", latitude: 37.2625, longitude: 35.6625 },
      { name: "Karaisalı", latitude: 37.2581, longitude: 35.0608 },
      { name: "Karataş", latitude: 36.5719, longitude: 35.3822 },
      { name: "Kozan", latitude: 37.4552, longitude: 35.8157 },
      { name: "Pozantı", latitude: 37.4272, longitude: 34.8722 },
      { name: "Saimbeyli", latitude: 37.9869, longitude: 36.0886 },
      { name: "Sarıçam", latitude: 37.0439, longitude: 35.4247 },
      { name: "Seyhan", latitude: 36.9914, longitude: 35.3308 },
      { name: "Tufanbeyli", latitude: 38.2625, longitude: 36.2208 },
      { name: "Yumurtalık", latitude: 36.7689, longitude: 35.7917 },
      { name: "Yüreğir", latitude: 36.9861, longitude: 35.3672 },
    ],
  },
  {
    name: "Adıyaman",
    latitude: 37.7648,
    longitude: 38.2786,
    districts: [
      { name: "Merkez", latitude: 37.7648, longitude: 38.2786 },
      { name: "Besni", latitude: 37.6947, longitude: 37.8617 },
      { name: "Gölbaşı", latitude: 37.7836, longitude: 37.6464 },
      { name: "Kahta", latitude: 37.7819, longitude: 38.6225 },
    ],
  },
  {
    name: "Afyonkarahisar",
    latitude: 38.7507,
    longitude: 30.5567,
    districts: [
      { name: "Merkez", latitude: 38.7507, longitude: 30.5567 },
      { name: "Bolvadin", latitude: 38.7111, longitude: 31.0489 },
      { name: "Dinar", latitude: 38.0658, longitude: 30.1647 },
      { name: "Sandıklı", latitude: 38.4647, longitude: 30.2692 },
    ],
  },
  {
    name: "Ağrı",
    latitude: 39.7191,
    longitude: 43.0503,
    districts: [
      { name: "Merkez", latitude: 39.7191, longitude: 43.0503 },
      { name: "Doğubayazıt", latitude: 39.5472, longitude: 44.0844 },
      { name: "Patnos", latitude: 39.2339, longitude: 42.8639 },
    ],
  },
  {
    name: "Aksaray",
    latitude: 38.3687,
    longitude: 34.037,
    districts: [{ name: "Merkez", latitude: 38.3687, longitude: 34.037 }],
  },
  {
    name: "Amasya",
    latitude: 40.6499,
    longitude: 35.8353,
    districts: [
      { name: "Merkez", latitude: 40.6499, longitude: 35.8353 },
      { name: "Merzifon", latitude: 40.8733, longitude: 35.4622 },
      { name: "Suluova", latitude: 40.8317, longitude: 35.6472 },
    ],
  },
  {
    name: "Ankara",
    latitude: 39.9334,
    longitude: 32.8597,
    districts: [
      { name: "Akyurt", latitude: 40.1339, longitude: 33.0847 },
      { name: "Altındağ", latitude: 39.9547, longitude: 32.8781 },
      { name: "Ayaş", latitude: 40.0172, longitude: 32.3333 },
      { name: "Bala", latitude: 39.555, longitude: 33.1233 },
      { name: "Beypazarı", latitude: 40.1675, longitude: 31.9211 },
      { name: "Çamlıdere", latitude: 40.4897, longitude: 32.4736 },
      { name: "Çankaya", latitude: 39.9182, longitude: 32.8614 },
      { name: "Çubuk", latitude: 40.2386, longitude: 33.0322 },
      { name: "Elmadağ", latitude: 39.9211, longitude: 33.2308 },
      { name: "Etimesgut", latitude: 39.9469, longitude: 32.6708 },
      { name: "Gölbaşı", latitude: 39.7969, longitude: 32.8069 },
      { name: "Güdül", latitude: 40.2108, longitude: 32.2447 },
      { name: "Haymana", latitude: 39.4336, longitude: 32.4956 },
      { name: "Kahramankazan", latitude: 40.2314, longitude: 32.6833 },
      { name: "Kalecik", latitude: 40.0972, longitude: 33.4083 },
      { name: "Keçiören", latitude: 39.9986, longitude: 32.8611 },
      { name: "Kızılcahamam", latitude: 40.4706, longitude: 32.6503 },
      { name: "Mamak", latitude: 39.9278, longitude: 32.9189 },
      { name: "Nallıhan", latitude: 40.1856, longitude: 31.3519 },
      { name: "Polatlı", latitude: 39.5842, longitude: 32.1472 },
      { name: "Pursaklar", latitude: 40.0389, longitude: 32.9022 },
      { name: "Sincan", latitude: 39.9742, longitude: 32.5819 },
      { name: "Şereflikoçhisar", latitude: 38.9389, longitude: 33.5389 },
      { name: "Yenimahalle", latitude: 39.9694, longitude: 32.8094 },
    ],
  },
  {
    name: "Antalya",
    latitude: 36.8969,
    longitude: 30.7133,
    districts: [
      { name: "Akseki", latitude: 37.0489, longitude: 31.7894 },
      { name: "Aksu", latitude: 36.9472, longitude: 30.8489 },
      { name: "Alanya", latitude: 36.5437, longitude: 31.9998 },
      { name: "Demre", latitude: 36.2444, longitude: 29.985 },
      { name: "Döşemealtı", latitude: 37.0189, longitude: 30.6064 },
      { name: "Elmalı", latitude: 36.7358, longitude: 29.9178 },
      { name: "Finike", latitude: 36.2981, longitude: 30.1464 },
      { name: "Gazipaşa", latitude: 36.2694, longitude: 32.3178 },
      { name: "Gündoğmuş", latitude: 36.8097, longitude: 31.9969 },
      { name: "İbradı", latitude: 37.0972, longitude: 31.6019 },
      { name: "Kaş", latitude: 36.2017, longitude: 29.6378 },
      { name: "Kemer", latitude: 36.5978, longitude: 30.5608 },
      { name: "Kepez", latitude: 36.9247, longitude: 30.7106 },
      { name: "Konyaaltı", latitude: 36.8764, longitude: 30.6308 },
      { name: "Korkuteli", latitude: 37.065, longitude: 30.1958 },
      { name: "Kumluca", latitude: 36.3694, longitude: 30.2869 },
      { name: "Manavgat", latitude: 36.7867, longitude: 31.4431 },
      { name: "Muratpaşa", latitude: 36.8841, longitude: 30.7056 },
      { name: "Serik", latitude: 36.9164, longitude: 31.0989 },
    ],
  },
  {
    name: "Ardahan",
    latitude: 41.1105,
    longitude: 42.7022,
    districts: [{ name: "Merkez", latitude: 41.1105, longitude: 42.7022 }],
  },
  {
    name: "Artvin",
    latitude: 41.1828,
    longitude: 41.8183,
    districts: [
      { name: "Merkez", latitude: 41.1828, longitude: 41.8183 },
      { name: "Hopa", latitude: 41.3906, longitude: 41.4197 },
    ],
  },
  {
    name: "Aydın",
    latitude: 37.856,
    longitude: 27.8416,
    districts: [
      { name: "Didim", latitude: 37.3758, longitude: 27.2678 },
      { name: "Efeler", latitude: 37.8481, longitude: 27.8453 },
      { name: "Kuşadası", latitude: 37.8579, longitude: 27.261 },
      { name: "Nazilli", latitude: 37.9125, longitude: 28.3206 },
      { name: "Söke", latitude: 37.7525, longitude: 27.4058 },
    ],
  },
  {
    name: "Balıkesir",
    latitude: 39.6484,
    longitude: 27.8826,
    districts: [
      { name: "Altıeylül", latitude: 39.6406, longitude: 27.8861 },
      { name: "Ayvalık", latitude: 39.3194, longitude: 26.6939 },
      { name: "Bandırma", latitude: 40.3522, longitude: 27.9767 },
      { name: "Edremit", latitude: 39.5961, longitude: 27.0244 },
      { name: "Gönen", latitude: 40.1047, longitude: 27.6539 },
      { name: "Karesi", latitude: 39.6533, longitude: 27.8811 },
    ],
  },
  {
    name: "Bartın",
    latitude: 41.6344,
    longitude: 32.3375,
    districts: [{ name: "Merkez", latitude: 41.6344, longitude: 32.3375 }],
  },
  {
    name: "Batman",
    latitude: 37.8812,
    longitude: 41.1351,
    districts: [{ name: "Merkez", latitude: 37.8812, longitude: 41.1351 }],
  },
  {
    name: "Bayburt",
    latitude: 40.2552,
    longitude: 40.2249,
    districts: [{ name: "Merkez", latitude: 40.2552, longitude: 40.2249 }],
  },
  {
    name: "Bilecik",
    latitude: 40.1451,
    longitude: 29.9799,
    districts: [
      { name: "Merkez", latitude: 40.1451, longitude: 29.9799 },
      { name: "Bozüyük", latitude: 39.9081, longitude: 30.0367 },
    ],
  },
  {
    name: "Bingöl",
    latitude: 38.8855,
    longitude: 40.4966,
    districts: [{ name: "Merkez", latitude: 38.8855, longitude: 40.4966 }],
  },
  {
    name: "Bitlis",
    latitude: 38.4006,
    longitude: 42.1095,
    districts: [
      { name: "Merkez", latitude: 38.4006, longitude: 42.1095 },
      { name: "Tatvan", latitude: 38.4917, longitude: 42.2817 },
    ],
  },
  {
    name: "Bolu",
    latitude: 40.7392,
    longitude: 31.6089,
    districts: [
      { name: "Merkez", latitude: 40.7392, longitude: 31.6089 },
      { name: "Gerede", latitude: 40.8003, longitude: 32.1969 },
    ],
  },
  {
    name: "Burdur",
    latitude: 37.7203,
    longitude: 30.2908,
    districts: [
      { name: "Merkez", latitude: 37.7203, longitude: 30.2908 },
      { name: "Bucak", latitude: 37.4592, longitude: 30.595 },
    ],
  },
  {
    name: "Bursa",
    latitude: 40.1826,
    longitude: 29.0665,
    districts: [
      { name: "Gemlik", latitude: 40.4322, longitude: 29.1567 },
      { name: "Gürsu", latitude: 40.2147, longitude: 29.1889 },
      { name: "İnegöl", latitude: 40.0781, longitude: 29.5133 },
      { name: "İznik", latitude: 40.4286, longitude: 29.7211 },
      { name: "Karacabey", latitude: 40.2136, longitude: 28.3611 },
      { name: "Kestel", latitude: 40.1981, longitude: 29.2119 },
      { name: "Mudanya", latitude: 40.3761, longitude: 28.8825 },
      { name: "Mustafakemalpaşa", latitude: 40.0369, longitude: 28.4117 },
      { name: "Nilüfer", latitude: 40.2119, longitude: 28.9839 },
      { name: "Orhangazi", latitude: 40.4892, longitude: 29.3086 },
      { name: "Osmangazi", latitude: 40.1885, longitude: 29.061 },
      { name: "Yenişehir", latitude: 40.2644, longitude: 29.6531 },
      { name: "Yıldırım", latitude: 40.1872, longitude: 29.1103 },
    ],
  },
  {
    name: "Çanakkale",
    latitude: 40.1553,
    longitude: 26.4142,
    districts: [
      { name: "Merkez", latitude: 40.1553, longitude: 26.4142 },
      { name: "Biga", latitude: 40.2281, longitude: 27.2422 },
      { name: "Gelibolu", latitude: 40.4103, longitude: 26.6708 },
    ],
  },
  {
    name: "Çankırı",
    latitude: 40.6013,
    longitude: 33.6134,
    districts: [{ name: "Merkez", latitude: 40.6013, longitude: 33.6134 }],
  },
  {
    name: "Çorum",
    latitude: 40.5506,
    longitude: 34.9556,
    districts: [
      { name: "Merkez", latitude: 40.5506, longitude: 34.9556 },
      { name: "Osmancık", latitude: 40.9742, longitude: 34.8017 },
      { name: "Sungurlu", latitude: 40.1656, longitude: 34.3711 },
    ],
  },
  {
    name: "Denizli",
    latitude: 37.7765,
    longitude: 29.0864,
    districts: [
      { name: "Acıpayam", latitude: 37.4239, longitude: 29.3492 },
      { name: "Çivril", latitude: 38.3014, longitude: 29.7389 },
      { name: "Merkezefendi", latitude: 37.775, longitude: 29.0603 },
      { name: "Pamukkale", latitude: 37.7833, longitude: 29.1067 },
    ],
  },
  {
    name: "Diyarbakır",
    latitude: 37.9144,
    longitude: 40.2306,
    districts: [
      { name: "Bağlar", latitude: 37.9136, longitude: 40.2147 },
      { name: "Bismil", latitude: 37.8467, longitude: 40.6661 },
      { name: "Ergani", latitude: 38.2692, longitude: 39.7625 },
      { name: "Kayapınar", latitude: 37.9403, longitude: 40.1753 },
      { name: "Sur", latitude: 37.9108, longitude: 40.2367 },
      { name: "Yenişehir", latitude: 37.9219, longitude: 40.2256 },
    ],
  },
  {
    name: "Düzce",
    latitude: 40.8438,
    longitude: 31.1565,
    districts: [
      { name: "Merkez", latitude: 40.8438, longitude: 31.1565 },
      { name: "Akçakoca", latitude: 41.0869, longitude: 31.1236 },
    ],
  },
  {
    name: "Edirne",
    latitude: 41.6818,
    longitude: 26.5623,
    districts: [
      { name: "Merkez", latitude: 41.6818, longitude: 26.5623 },
      { name: "Keşan", latitude: 40.8558, longitude: 26.6303 },
      { name: "Uzunköprü", latitude: 41.2694, longitude: 26.6861 },
    ],
  },
  {
    name: "Elazığ",
    latitude: 38.681,
    longitude: 39.2264,
    districts: [{ name: "Merkez", latitude: 38.681, longitude: 39.2264 }],
  },
  {
    name: "Erzincan",
    latitude: 39.75,
    longitude: 39.5,
    districts: [{ name: "Merkez", latitude: 39.75, longitude: 39.5 }],
  },
  {
    name: "Erzurum",
    latitude: 39.9043,
    longitude: 41.2679,
    districts: [
      { name: "Aziziye", latitude: 39.9411, longitude: 41.1069 },
      { name: "Oltu", latitude: 40.5494, longitude: 41.9958 },
      { name: "Palandöken", latitude: 39.8933, longitude: 41.2672 },
      { name: "Yakutiye", latitude: 39.9106, longitude: 41.2764 },
    ],
  },
  {
    name: "Eskişehir",
    latitude: 39.7767,
    longitude: 30.5206,
    districts: [
      { name: "Odunpazarı", latitude: 39.7667, longitude: 30.5256 },
      { name: "Sivrihisar", latitude: 39.4503, longitude: 31.5378 },
      { name: "Tepebaşı", latitude: 39.7867, longitude: 30.5056 },
    ],
  },
  {
    name: "Gaziantep",
    latitude: 37.0662,
    longitude: 37.3833,
    districts: [
      { name: "İslahiye", latitude: 37.0247, longitude: 36.6308 },
      { name: "Nizip", latitude: 37.0097, longitude: 37.7942 },
      { name: "Şahinbey", latitude: 37.0581, longitude: 37.3728 },
      { name: "Şehitkamil", latitude: 37.0819, longitude: 37.3769 },
    ],
  },
  {
    name: "Giresun",
    latitude: 40.9128,
    longitude: 38.3895,
    districts: [
      { name: "Merkez", latitude: 40.9128, longitude: 38.3895 },
      { name: "Bulancak", latitude: 40.9372, longitude: 38.2292 },
    ],
  },
  {
    name: "Gümüşhane",
    latitude: 40.4603,
    longitude: 39.4814,
    districts: [{ name: "Merkez", latitude: 40.4603, longitude: 39.4814 }],
  },
  {
    name: "Hakkari",
    latitude: 37.5744,
    longitude: 43.7408,
    districts: [
      { name: "Merkez", latitude: 37.5744, longitude: 43.7408 },
      { name: "Yüksekova", latitude: 37.5736, longitude: 44.2872 },
    ],
  },
  {
    name: "Hatay",
    latitude: 36.2023,
    longitude: 36.1613,
    districts: [
      { name: "Antakya", latitude: 36.2023, longitude: 36.1613 },
      { name: "Defne", latitude: 36.1833, longitude: 36.1356 },
      { name: "Dörtyol", latitude: 36.8439, longitude: 36.2236 },
      { name: "İskenderun", latitude: 36.5872, longitude: 36.1733 },
      { name: "Kırıkhan", latitude: 36.4986, longitude: 36.3536 },
      { name: "Reyhanlı", latitude: 36.2692, longitude: 36.5672 },
    ],
  },
  {
    name: "Iğdır",
    latitude: 39.9237,
    longitude: 44.045,
    districts: [{ name: "Merkez", latitude: 39.9237, longitude: 44.045 }],
  },
  {
    name: "Isparta",
    latitude: 37.7648,
    longitude: 30.5566,
    districts: [
      { name: "Merkez", latitude: 37.7648, longitude: 30.5566 },
      { name: "Eğirdir", latitude: 37.8736, longitude: 30.8489 },
      { name: "Yalvaç", latitude: 38.2953, longitude: 31.1783 },
    ],
  },
  {
    name: "İstanbul",
    latitude: 41.0082,
    longitude: 28.9784,
    districts: [
      { name: "Adalar", latitude: 40.8763, longitude: 29.1286 },
      { name: "Arnavutköy", latitude: 41.1856, longitude: 28.7406 },
      { name: "Ataşehir", latitude: 40.9923, longitude: 29.1244 },
      { name: "Avcılar", latitude: 40.9792, longitude: 28.7214 },
      { name: "Bağcılar", latitude: 41.039, longitude: 28.8567 },
      { name: "Bahçelievler", latitude: 40.9975, longitude: 28.8506 },
      { name: "Bakırköy", latitude: 40.9808, longitude: 28.8722 },
      { name: "Başakşehir", latitude: 41.0972, longitude: 28.8061 },
      { name: "Bayrampaşa", latitude: 41.0467, longitude: 28.9022 },
      { name: "Beşiktaş", latitude: 41.0422, longitude: 29.0067 },
      { name: "Beykoz", latitude: 41.1356, longitude: 29.0922 },
      { name: "Beylikdüzü", latitude: 41.0019, longitude: 28.6419 },
      { name: "Beyoğlu", latitude: 41.0369, longitude: 28.9775 },
      { name: "Büyükçekmece", latitude: 41.0206, longitude: 28.585 },
      { name: "Çatalca", latitude: 41.1436, longitude: 28.4614 },
      { name: "Çekmeköy", latitude: 41.0339, longitude: 29.1778 },
      { name: "Esenler", latitude: 41.0436, longitude: 28.8761 },
      { name: "Esenyurt", latitude: 41.0342, longitude: 28.6801 },
      { name: "Eyüpsultan", latitude: 41.0481, longitude: 28.9333 },
      { name: "Fatih", latitude: 41.0186, longitude: 28.9394 },
      { name: "Gaziosmanpaşa", latitude: 41.0578, longitude: 28.9125 },
      { name: "Güngören", latitude: 41.0211, longitude: 28.8719 },
      { name: "Kadıköy", latitude: 40.9819, longitude: 29.0297 },
      { name: "Kağıthane", latitude: 41.0819, longitude: 28.9736 },
      { name: "Kartal", latitude: 40.8886, longitude: 29.1856 },
      { name: "Küçükçekmece", latitude: 41.0003, longitude: 28.7797 },
      { name: "Maltepe", latitude: 40.9358, longitude: 29.155 },
      { name: "Pendik", latitude: 40.8753, longitude: 29.2336 },
      { name: "Sancaktepe", latitude: 41.0031, longitude: 29.2314 },
      { name: "Sarıyer", latitude: 41.1667, longitude: 29.05 },
      { name: "Silivri", latitude: 41.0736, longitude: 28.2464 },
      { name: "Sultanbeyli", latitude: 40.9608, longitude: 29.2706 },
      { name: "Sultangazi", latitude: 41.1036, longitude: 28.8617 },
      { name: "Şile", latitude: 41.1753, longitude: 29.6131 },
      { name: "Şişli", latitude: 41.0603, longitude: 28.9872 },
      { name: "Tuzla", latitude: 40.8161, longitude: 29.3006 },
      { name: "Ümraniye", latitude: 41.0164, longitude: 29.1247 },
      { name: "Üsküdar", latitude: 41.0233, longitude: 29.0153 },
      { name: "Zeytinburnu", latitude: 40.9944, longitude: 28.9044 },
    ],
  },
  {
    name: "İzmir",
    latitude: 38.4237,
    longitude: 27.1428,
    districts: [
      { name: "Aliağa", latitude: 38.7994, longitude: 26.9708 },
      { name: "Balçova", latitude: 38.3908, longitude: 27.0497 },
      { name: "Bayraklı", latitude: 38.4622, longitude: 27.1661 },
      { name: "Bergama", latitude: 39.1208, longitude: 27.1806 },
      { name: "Bornova", latitude: 38.4622, longitude: 27.2167 },
      { name: "Buca", latitude: 38.3889, longitude: 27.1753 },
      { name: "Çeşme", latitude: 38.3236, longitude: 26.3028 },
      { name: "Çiğli", latitude: 38.4956, longitude: 27.0594 },
      { name: "Gaziemir", latitude: 38.3247, longitude: 27.1281 },
      { name: "Güzelbahçe", latitude: 38.3711, longitude: 26.8919 },
      { name: "Karabağlar", latitude: 38.3764, longitude: 27.1219 },
      { name: "Karşıyaka", latitude: 38.4603, longitude: 27.1106 },
      { name: "Kemalpaşa", latitude: 38.4264, longitude: 27.4167 },
      { name: "Konak", latitude: 38.4189, longitude: 27.1287 },
      { name: "Menemen", latitude: 38.6069, longitude: 27.0711 },
      { name: "Narlıdere", latitude: 38.3956, longitude: 26.9983 },
      { name: "Ödemiş", latitude: 38.2275, longitude: 27.9719 },
      { name: "Seferihisar", latitude: 38.1969, longitude: 26.8386 },
      { name: "Torbalı", latitude: 38.1536, longitude: 27.3622 },
      { name: "Urla", latitude: 38.3228, longitude: 26.7647 },
    ],
  },
  {
    name: "Kahramanmaraş",
    latitude: 37.5858,
    longitude: 36.9371,
    districts: [
      { name: "Dulkadiroğlu", latitude: 37.575, longitude: 36.9497 },
      { name: "Elbistan", latitude: 38.2058, longitude: 37.1983 },
      { name: "Onikişubat", latitude: 37.5872, longitude: 36.9128 },
    ],
  },
  {
    name: "Karabük",
    latitude: 41.2061,
    longitude: 32.6204,
    districts: [
      { name: "Merkez", latitude: 41.2061, longitude: 32.6204 },
      { name: "Safranbolu", latitude: 41.2508, longitude: 32.6942 },
    ],
  },
  {
    name: "Karaman",
    latitude: 37.1759,
    longitude: 33.2287,
    districts: [{ name: "Merkez", latitude: 37.1759, longitude: 33.2287 }],
  },
  {
    name: "Kars",
    latitude: 40.6167,
    longitude: 43.1,
    districts: [{ name: "Merkez", latitude: 40.6167, longitude: 43.1 }],
  },
  {
    name: "Kastamonu",
    latitude: 41.3887,
    longitude: 33.7827,
    districts: [{ name: "Merkez", latitude: 41.3887, longitude: 33.7827 }],
  },
  {
    name: "Kayseri",
    latitude: 38.7312,
    longitude: 35.4787,
    districts: [
      { name: "Kocasinan", latitude: 38.7422, longitude: 35.4711 },
      { name: "Melikgazi", latitude: 38.7208, longitude: 35.4894 },
      { name: "Talas", latitude: 38.6889, longitude: 35.5536 },
    ],
  },
  {
    name: "Kırıkkale",
    latitude: 39.8468,
    longitude: 33.5153,
    districts: [{ name: "Merkez", latitude: 39.8468, longitude: 33.5153 }],
  },
  {
    name: "Kırklareli",
    latitude: 41.7333,
    longitude: 27.2167,
    districts: [
      { name: "Merkez", latitude: 41.7333, longitude: 27.2167 },
      { name: "Lüleburgaz", latitude: 41.4056, longitude: 27.3592 },
    ],
  },
  {
    name: "Kırşehir",
    latitude: 39.1425,
    longitude: 34.1709,
    districts: [{ name: "Merkez", latitude: 39.1425, longitude: 34.1709 }],
  },
  {
    name: "Kilis",
    latitude: 36.7184,
    longitude: 37.1212,
    districts: [{ name: "Merkez", latitude: 36.7184, longitude: 37.1212 }],
  },
  {
    name: "Kocaeli",
    latitude: 40.7654,
    longitude: 29.9408,
    districts: [
      { name: "Başiskele", latitude: 40.7136, longitude: 29.9369 },
      { name: "Çayırova", latitude: 40.8244, longitude: 29.3717 },
      { name: "Darıca", latitude: 40.7697, longitude: 29.3753 },
      { name: "Derince", latitude: 40.7556, longitude: 29.8306 },
      { name: "Gebze", latitude: 40.8028, longitude: 29.4307 },
      { name: "Gölcük", latitude: 40.7167, longitude: 29.8194 },
      { name: "İzmit", latitude: 40.7654, longitude: 29.9408 },
      { name: "Körfez", latitude: 40.7761, longitude: 29.7364 },
    ],
  },
  {
    name: "Konya",
    latitude: 37.8746,
    longitude: 32.4932,
    districts: [
      { name: "Akşehir", latitude: 38.3575, longitude: 31.4164 },
      { name: "Ereğli", latitude: 37.5133, longitude: 34.0467 },
      { name: "Karatay", latitude: 37.8719, longitude: 32.5189 },
      { name: "Meram", latitude: 37.8556, longitude: 32.4567 },
      { name: "Selçuklu", latitude: 37.8936, longitude: 32.4919 },
    ],
  },
  {
    name: "Kütahya",
    latitude: 39.4167,
    longitude: 29.9833,
    districts: [
      { name: "Merkez", latitude: 39.4167, longitude: 29.9833 },
      { name: "Tavşanlı", latitude: 39.5469, longitude: 29.4986 },
    ],
  },
  {
    name: "Malatya",
    latitude: 38.3552,
    longitude: 38.3095,
    districts: [
      { name: "Battalgazi", latitude: 38.355, longitude: 38.3347 },
      { name: "Yeşilyurt", latitude: 38.3333, longitude: 38.2833 },
    ],
  },
  {
    name: "Manisa",
    latitude: 38.6191,
    longitude: 27.4289,
    districts: [
      { name: "Akhisar", latitude: 38.9189, longitude: 27.8403 },
      { name: "Salihli", latitude: 38.4831, longitude: 28.1392 },
      { name: "Şehzadeler", latitude: 38.6131, longitude: 27.4342 },
      { name: "Turgutlu", latitude: 38.4981, longitude: 27.7022 },
      { name: "Yunusemre", latitude: 38.6228, longitude: 27.4053 },
    ],
  },
  {
    name: "Mardin",
    latitude: 37.3212,
    longitude: 40.7245,
    districts: [
      { name: "Artuklu", latitude: 37.3131, longitude: 40.735 },
      { name: "Kızıltepe", latitude: 37.1939, longitude: 40.5861 },
      { name: "Midyat", latitude: 37.4203, longitude: 41.3392 },
    ],
  },
  {
    name: "Mersin",
    latitude: 36.8121,
    longitude: 34.6415,
    districts: [
      { name: "Akdeniz", latitude: 36.8036, longitude: 34.6331 },
      { name: "Erdemli", latitude: 36.605, longitude: 34.3083 },
      { name: "Mezitli", latitude: 36.7586, longitude: 34.5442 },
      { name: "Tarsus", latitude: 36.9177, longitude: 34.8928 },
      { name: "Toroslar", latitude: 36.8358, longitude: 34.6231 },
      { name: "Yenişehir", latitude: 36.7836, longitude: 34.5836 },
    ],
  },
  {
    name: "Muğla",
    latitude: 37.2153,
    longitude: 28.3636,
    districts: [
      { name: "Bodrum", latitude: 37.0344, longitude: 27.4305 },
      { name: "Fethiye", latitude: 36.6217, longitude: 29.1164 },
      { name: "Marmaris", latitude: 36.855, longitude: 28.2742 },
      { name: "Menteşe", latitude: 37.2153, longitude: 28.3636 },
      { name: "Milas", latitude: 37.3164, longitude: 27.7839 },
    ],
  },
  {
    name: "Muş",
    latitude: 38.7432,
    longitude: 41.5065,
    districts: [{ name: "Merkez", latitude: 38.7432, longitude: 41.5065 }],
  },
  {
    name: "Nevşehir",
    latitude: 38.6244,
    longitude: 34.7239,
    districts: [
      { name: "Merkez", latitude: 38.6244, longitude: 34.7239 },
      { name: "Ürgüp", latitude: 38.6308, longitude: 34.9122 },
    ],
  },
  {
    name: "Niğde",
    latitude: 37.9667,
    longitude: 34.6833,
    districts: [
      { name: "Merkez", latitude: 37.9667, longitude: 34.6833 },
      { name: "Bor", latitude: 37.8906, longitude: 34.5589 },
    ],
  },
  {
    name: "Ordu",
    latitude: 40.9839,
    longitude: 37.8764,
    districts: [
      { name: "Altınordu", latitude: 40.9862, longitude: 37.8797 },
      { name: "Fatsa", latitude: 41.0281, longitude: 37.5019 },
      { name: "Ünye", latitude: 41.1286, longitude: 37.2833 },
    ],
  },
  {
    name: "Osmaniye",
    latitude: 37.0742,
    longitude: 36.2478,
    districts: [
      { name: "Merkez", latitude: 37.0742, longitude: 36.2478 },
      { name: "Kadirli", latitude: 37.3739, longitude: 36.0961 },
    ],
  },
  {
    name: "Rize",
    latitude: 41.0201,
    longitude: 40.5234,
    districts: [
      { name: "Merkez", latitude: 41.0201, longitude: 40.5234 },
      { name: "Çayeli", latitude: 41.0919, longitude: 40.7289 },
    ],
  },
  {
    name: "Sakarya",
    latitude: 40.7569,
    longitude: 30.3783,
    districts: [
      { name: "Adapazarı", latitude: 40.7769, longitude: 30.4033 },
      { name: "Erenler", latitude: 40.755, longitude: 30.4083 },
      { name: "Hendek", latitude: 40.7994, longitude: 30.7481 },
      { name: "Serdivan", latitude: 40.7611, longitude: 30.3653 },
    ],
  },
  {
    name: "Samsun",
    latitude: 41.2867,
    longitude: 36.33,
    districts: [
      { name: "Atakum", latitude: 41.3292, longitude: 36.2669 },
      { name: "Bafra", latitude: 41.5678, longitude: 35.9069 },
      { name: "Canik", latitude: 41.2636, longitude: 36.3519 },
      { name: "Çarşamba", latitude: 41.1986, longitude: 36.7219 },
      { name: "İlkadım", latitude: 41.2867, longitude: 36.33 },
    ],
  },
  {
    name: "Siirt",
    latitude: 37.9333,
    longitude: 41.95,
    districts: [{ name: "Merkez", latitude: 37.9333, longitude: 41.95 }],
  },
  {
    name: "Sinop",
    latitude: 42.0231,
    longitude: 35.1531,
    districts: [{ name: "Merkez", latitude: 42.0231, longitude: 35.1531 }],
  },
  {
    name: "Sivas",
    latitude: 39.7477,
    longitude: 37.0179,
    districts: [{ name: "Merkez", latitude: 39.7477, longitude: 37.0179 }],
  },
  {
    name: "Şanlıurfa",
    latitude: 37.1591,
    longitude: 38.7969,
    districts: [
      { name: "Eyyübiye", latitude: 37.1369, longitude: 38.7956 },
      { name: "Haliliye", latitude: 37.1674, longitude: 38.7955 },
      { name: "Karaköprü", latitude: 37.2111, longitude: 38.7958 },
      { name: "Siverek", latitude: 37.755, longitude: 39.3167 },
    ],
  },
  {
    name: "Şırnak",
    latitude: 37.5164,
    longitude: 42.4611,
    districts: [
      { name: "Merkez", latitude: 37.5164, longitude: 42.4611 },
      { name: "Cizre", latitude: 37.3272, longitude: 42.1903 },
    ],
  },
  {
    name: "Tekirdağ",
    latitude: 40.9833,
    longitude: 27.5167,
    districts: [
      { name: "Çerkezköy", latitude: 41.285, longitude: 28.0003 },
      { name: "Çorlu", latitude: 41.1592, longitude: 27.8 },
      { name: "Süleymanpaşa", latitude: 40.978, longitude: 27.511 },
    ],
  },
  {
    name: "Tokat",
    latitude: 40.3167,
    longitude: 36.55,
    districts: [
      { name: "Merkez", latitude: 40.3167, longitude: 36.55 },
      { name: "Erbaa", latitude: 40.6714, longitude: 36.5678 },
      { name: "Turhal", latitude: 40.3867, longitude: 36.0853 },
    ],
  },
  {
    name: "Trabzon",
    latitude: 41.0015,
    longitude: 39.7178,
    districts: [
      { name: "Akçaabat", latitude: 41.0211, longitude: 39.5719 },
      { name: "Ortahisar", latitude: 41.0027, longitude: 39.7168 },
      { name: "Yomra", latitude: 40.9553, longitude: 39.8556 },
    ],
  },
  {
    name: "Tunceli",
    latitude: 39.1079,
    longitude: 39.5401,
    districts: [{ name: "Merkez", latitude: 39.1079, longitude: 39.5401 }],
  },
  {
    name: "Uşak",
    latitude: 38.6823,
    longitude: 29.4082,
    districts: [{ name: "Merkez", latitude: 38.6823, longitude: 29.4082 }],
  },
  {
    name: "Van",
    latitude: 38.4891,
    longitude: 43.4089,
    districts: [
      { name: "Edremit", latitude: 38.4239, longitude: 43.2572 },
      { name: "İpekyolu", latitude: 38.4942, longitude: 43.38 },
      { name: "Tuşba", latitude: 38.5289, longitude: 43.3767 },
    ],
  },
  {
    name: "Yalova",
    latitude: 40.65,
    longitude: 29.2667,
    districts: [{ name: "Merkez", latitude: 40.65, longitude: 29.2667 }],
  },
  {
    name: "Yozgat",
    latitude: 39.8181,
    longitude: 34.8147,
    districts: [{ name: "Merkez", latitude: 39.8181, longitude: 34.8147 }],
  },
  {
    name: "Zonguldak",
    latitude: 41.4564,
    longitude: 31.7987,
    districts: [
      { name: "Merkez", latitude: 41.4564, longitude: 31.7987 },
      { name: "Ereğli", latitude: 41.2819, longitude: 31.4236 },
    ],
  },
];

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const earthRadiusKm = 6371.0088;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function findNearestLocation(
  latitude: number,
  longitude: number
): { city: string; district: string } | null {
  let bestCity: CityLocation | null = null;
  let bestDistrict = "";
  let bestDistance = Infinity;

  for (const city of TURKEY_CITIES) {
    for (const district of city.districts) {
      const dist = distanceKm(latitude, longitude, district.latitude, district.longitude);
      if (dist < bestDistance) {
        bestDistance = dist;
        bestCity = city;
        bestDistrict = district.name;
      }
    }

    const cityCenterDist = distanceKm(latitude, longitude, city.latitude, city.longitude);
    if (cityCenterDist < bestDistance) {
      bestDistance = cityCenterDist;
      bestCity = city;
      bestDistrict = city.districts[0]?.name ?? "";
    }
  }

  if (!bestCity || bestDistance > 150) {
    return null;
  }

  return { city: bestCity.name, district: bestDistrict };
}
