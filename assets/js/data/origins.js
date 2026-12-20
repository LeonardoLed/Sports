/* =====================================================================
   CATÁLOGO DE ORÍGENES  ·  fuente ÚNICA para la página y para el SQL

   Regla de presentación:
     - CLUB       -> su PAÍS                         (Arsenal: "Inglaterra")
     - SELECCIÓN  -> su FEDERACIÓN y su REGIÓN       (Portugal: "UEFA · Europa")

   Para agregar un club nuevo: ponlo en la lista de su país (CLUB_COUNTRIES).
   Los nombres se comparan sin acentos ni mayúsculas, y sin "FC", "SC" ni "Club",
   así que "Al-Sadd SC", "Al Sadd" y "al-sadd" son lo mismo.
   Después ejecuta  node tools/generate_origins_sql.js  para regenerar el SQL.

   Nota: "Barcelona SC" (Ecuador) y "Olimpia" son ambiguos con otros clubes del mismo
   nombre, por eso no están: para esos se captura el país del rival en Gestión.
   ===================================================================== */

// País -> federación y región (también sirve para ubicar a los rivales de selecciones)
const COUNTRY_GROUPS = [
  {federation:'UEFA', region:'Europa', countries:[
    'Albania','Alemania','Andorra','Armenia','Austria','Azerbaiyán','Bélgica','Bielorrusia','Bosnia y Herzegovina','Bulgaria',
    'Chipre','Croacia','Dinamarca','Eslovaquia','Eslovenia','España','Estonia','Finlandia','Francia','Georgia','Gibraltar',
    'Gales','Grecia','Hungría','Inglaterra','Irlanda','Irlanda del Norte','Islandia','Islas Feroe','Israel','Italia','Kazajistán',
    'Kosovo','Letonia','Liechtenstein','Lituania','Luxemburgo','Macedonia del Norte','Malta','Moldavia','Montenegro','Noruega',
    'Países Bajos','Polonia','Portugal','República Checa','Rumania','Rusia','San Marino','Escocia','Serbia','Suecia','Suiza',
    'Turquía','Ucrania']},
  {federation:'CAF', region:'África', countries:[
    'Argelia','Angola','Benín','Botsuana','Burkina Faso','Burundi','Cabo Verde','Camerún','Chad','Comoras','Congo','RD Congo',
    'Costa de Marfil','Yibuti','Egipto','Guinea Ecuatorial','Eritrea','Esuatini','Etiopía','Gabón','Gambia','Ghana','Guinea',
    'Guinea-Bisáu','Kenia','Lesoto','Liberia','Libia','Madagascar','Malaui','Malí','Mauritania','Mauricio','Marruecos','Mozambique',
    'Namibia','Níger','Nigeria','Ruanda','Santo Tomé y Príncipe','Senegal','Seychelles','Sierra Leona','Somalia','Sudáfrica','Sudán',
    'Sudán del Sur','Tanzania','Togo','Túnez','Uganda','Zambia','Zimbabue']},
  {federation:'AFC', region:'Asia', countries:[
    'Afganistán','Arabia Saudita','Baréin','Bangladés','Myanmar','Brunéi','Bután','Camboya','Catar','China','Corea del Norte',
    'Corea del Sur','Emiratos Árabes Unidos','Filipinas','Guam','Hong Kong','India','Indonesia','Irak','Irán','Japón','Jordania',
    'Kirguistán','Kuwait','Laos','Líbano','Macao','Malasia','Maldivas','Mongolia','Nepal','Omán','Pakistán','Palestina','Singapur',
    'Siria','Sri Lanka','Tailandia','Taipéi Chino','Tayikistán','Timor Oriental','Turkmenistán','Uzbekistán','Vietnam','Yemen']},
  {federation:'AFC', region:'Oceanía', countries:['Australia']},          // Australia compite en la AFC
  {federation:'CONMEBOL', region:'América del Sur', countries:[
    'Argentina','Bolivia','Brasil','Chile','Colombia','Ecuador','Paraguay','Perú','Uruguay','Venezuela']},
  {federation:'CONCACAF', region:'América del Norte', countries:['México','Estados Unidos','Canadá']},
  {federation:'CONCACAF', region:'América Central', countries:[
    'Belice','Costa Rica','El Salvador','Guatemala','Honduras','Nicaragua','Panamá']},
  {federation:'CONCACAF', region:'Caribe', countries:[
    'Antigua y Barbuda','Aruba','Bahamas','Barbados','Bermudas','Islas Caimán','Cuba','Curazao','Dominica','Granada','Guyana',
    'Guayana Francesa','Guadalupe','Haití','Jamaica','Martinica','Montserrat','Puerto Rico','República Dominicana',
    'San Cristóbal y Nieves','Santa Lucía','San Vicente y las Granadinas','Surinam','Trinidad y Tobago']},
  {federation:'OFC', region:'Oceanía', countries:[
    'Nueva Zelanda','Fiyi','Islas Salomón','Papúa Nueva Guinea','Vanuatu','Tahití','Nueva Caledonia','Samoa','Tonga',
    'Islas Cook','Samoa Americana']},
];

// Variantes de escritura -> nombre canónico del país
const COUNTRY_ALIAS = {
  'USA':'Estados Unidos','EE.UU.':'Estados Unidos','EEUU':'Estados Unidos','Estados Unidos de América':'Estados Unidos','United States':'Estados Unidos',
  'Qatar':'Catar','Aleamania':'Alemania','Germany':'Alemania','Turkemenistán':'Turkmenistán','Turkmenistan':'Turkmenistán',
  'Holanda':'Países Bajos','Netherlands':'Países Bajos','England':'Inglaterra','Spain':'España','France':'Francia','Italy':'Italia',
  'Brazil':'Brasil','Mexico':'México','Japan':'Japón','South Korea':'Corea del Sur','Corea':'Corea del Sur','Saudi Arabia':'Arabia Saudita',
  'Emiratos':'Emiratos Árabes Unidos','EAU':'Emiratos Árabes Unidos','UAE':'Emiratos Árabes Unidos',
  'Rep. Checa':'República Checa','Chequia':'República Checa','Czech Republic':'República Checa',
  'Congo DR':'RD Congo','DR Congo':'RD Congo','República Democrática del Congo':'RD Congo','Rep. Dem. del Congo':'RD Congo',
  'Costa de Marfil ':'Costa de Marfil','Ivory Coast':'Costa de Marfil','Bosnia':'Bosnia y Herzegovina','Macedonia':'Macedonia del Norte',
  'Turkiye':'Turquía','Türkiye':'Turquía','Birmania':'Myanmar','Guyana Francesa':'Guayana Francesa','Guayana':'Guyana',
  'Trinidad':'Trinidad y Tobago','Rusia ':'Rusia','Sudafrica':'Sudáfrica','Nueva Zelandia':'Nueva Zelanda','Escocia ':'Escocia',
};

// Club -> país. Cada lista es de un país; los nombres pueden llevar acentos.
const CLUB_COUNTRIES = {
  'España':['Real Madrid','FC Barcelona','Atlético de Madrid','Athletic Club Bilbao','Athletic Club','Real Sociedad','Real Betis','Villarreal','Villareal',
    'Sevilla','Valencia','Celta de Vigo','Osasuna','Getafe','Rayo Vallecano','Mallorca','Girona','Alavés','Espanyol','RCD Espanyol','Levante',
    'Elche','Real Oviedo','Albacete','Las Palmas','Leganés','Real Valladolid','Cádiz','Granada','Almería','Deportivo La Coruña','Sporting de Gijón',
    'Real Zaragoza','Racing de Santander','Málaga','Eibar','Huesca','Burgos','Tenerife','Mirandés','Cultural Leonesa','Córdoba','Castellón','Real Ávila','Real Ávila CF','CE Europa'],
  'Inglaterra':['Arsenal','Manchester City','Manchester United','Liverpool','Chelsea','Tottenham','Newcastle United','Aston Villa','West Ham','Brighton',
    'Everton','Fulham','Crystal Palace','Brentford','Wolverhampton','Nottingham Forest','Bournemouth','Leeds United','Burnley','Sunderland',
    'Leicester City','Southampton','Ipswich Town'],
  'Alemania':['Bayern Munich','Bayer Munich','Bayern Múnich','Borussia Dortmund','Bayer Leverkusen','RB Leipzig','Eintracht Frankfurt','VfB Stuttgart',
    'Wolfsburgo','Borussia Mönchengladbach','Friburgo','Hoffenheim','Union Berlin','Werder Bremen','Mainz','Augsburgo','Heidenheim','St. Pauli',
    'Hamburgo','Colonia','Schalke 04'],
  'Italia':['Juventus','Inter','Inter de Milán','AC Milan','Milan','Napoli','Roma','Lazio','Atalanta','Fiorentina','Bologna','Torino','Udinese','Genoa',
    'Como','Cagliari','Parma','Lecce','Verona','Sassuolo','Pisa','Cremonese'],
  'Francia':['PSG','Paris Saint-Germain','AS Mónaco','Mónaco','Olympique de Marsella','Marsella','Olympique Lyon','Lyon','Lille','Nice','Lens','Rennes',
    'Estrasburgo','Nantes','Toulouse','Brest','Reims','Montpellier','Angers','Le Havre','Auxerre','Metz','Lorient','Paris FC'],
  'Portugal':['Benfica','Porto','Sporting CP','Sporting de Lisboa','Braga','Vitória de Guimarães','Boavista','Famalicão','Estoril','Gil Vicente'],
  'Países Bajos':['Ajax','PSV','PSV Eindhoven','Feyenoord','AZ Alkmaar','FC Twente','Utrecht'],
  'Bélgica':['Club Brujas','Brujas','Anderlecht','Unión Saint-Gilloise','Genk','Gante','Standard de Lieja'],
  'Grecia':['AEK Atenas','AEK Athens','Olympiacos','Panathinaikos','PAOK','Aris'],
  'Turquía':['Galatasaray','Fenerbahçe','Besiktas','Trabzonspor','Basaksehir'],
  'Escocia':['Celtic','Rangers'],
  'Austria':['Red Bull Salzburgo','Salzburgo','Sturm Graz','Rapid Viena'],
  'Suiza':['Young Boys','Basilea','Servette','Lugano'],
  'Dinamarca':['Copenhague','Midtjylland','Brøndby'],
  'Croacia':['Dinamo Zagreb','Hajduk Split'],
  'Serbia':['Estrella Roja','Partizan'],
  'República Checa':['Sparta Praga','Slavia Praga','Viktoria Plzeň'],
  'Ucrania':['Shakhtar Donetsk','Dinamo Kiev'],
  'Noruega':['Bodø/Glimt','Molde'],
  'Suecia':['Malmö'],
  'Chipre':['Pafos'],
  'Israel':['Maccabi Tel Aviv','Hapoel Be\'er Sheva'],
  'Kazajistán':['Kairat Almaty'],
  'Azerbaiyán':['Qarabag'],
  'Polonia':['Legia Varsovia'],
  'Hungría':['Ferencváros'],
  'Rumania':['FCSB'],
  'Bulgaria':['Ludogorets'],
  'Eslovaquia':['Slovan Bratislava'],

  'México':['América','Guadalajara','Chivas','Cruz Azul','Pumas UNAM','Tigres UANL','Monterrey','Toluca','Santos Laguna','Pachuca','León','Atlas',
    'Puebla','Necaxa','Querétaro','Tijuana','Mazatlán','Atlético de San Luis','Juárez','Juarez'],
  'Estados Unidos':['San Diego','LA Galaxy','LAFC','Inter Miami','Seattle Sounders','Portland Timbers','Columbus Crew','Atlanta United','New York City',
    'New York Red Bulls','Philadelphia Union','Orlando City','Nashville','Charlotte','Cincinnati','Chicago Fire','Colorado Rapids','Dallas','Houston Dynamo',
    'Minnesota United','Real Salt Lake','San Jose Earthquakes','Sporting Kansas City','St. Louis City','New England Revolution','DC United','Austin',
    // franquicias de la NFL
    'Dallas Cowboys','New York Giants','Philadelphia Eagles','Washington Commanders','Green Bay Packers','Chicago Bears','Detroit Lions','Minnesota Vikings',
    'Tampa Bay Buccaneers','New Orleans Saints','Atlanta Falcons','Carolina Panthers','San Francisco 49ers','Seattle Seahawks','Los Angeles Rams','Arizona Cardinals',
    'Kansas City Chiefs','Las Vegas Raiders','Los Angeles Chargers','Denver Broncos','Buffalo Bills','Miami Dolphins','New England Patriots','New York Jets',
    'Baltimore Ravens','Pittsburgh Steelers','Cleveland Browns','Cincinnati Bengals','Houston Texans','Indianapolis Colts','Jacksonville Jaguars','Tennessee Titans',
    'Buccaneers','Giants','Eagles','Commanders','Packers','Bears','Lions','Vikings','Saints','Falcons','Panthers','49ers','Seahawks','Rams','Cardinals',
    'Chiefs','Raiders','Chargers','Broncos','Bills','Dolphins','Patriots','Jets','Ravens','Steelers','Browns','Bengals','Texans','Colts','Jaguars','Titans'],
  'Canadá':['Vancouver Whitecaps','Toronto','Montréal','CF Montréal','Forge','Cavalry'],
  'Costa Rica':['Saprissa','Alajuelense','Herediano'],
  'Honduras':['Motagua'],
  'Guatemala':['Comunicaciones'],

  'Arabia Saudita':['Al Nassr','Al Hilal','Al-Ahli','Al Ahli Saudi','Al Shabab','Al Shabab KSA','Al-Ittihad','Al-Ittihad Jeddah','Al Qadisiyah','Damac','Al-Taawoun',
    'Al Kholood','Al-Riyadh','Al Fateh','Al-Hazem','Al-Najma','Al Faiha','Al-Fayha','NEOM','Al Khaleej','Al-Okhdood','Al-Ettifaq','Al-Raed','Abha','Al-Orobah'],
  'Catar':['Al-Sadd','Al Sadd','Al-Gharafa','Al-Duhail','Al Rayyan','Al-Arabi','Al Wakrah','Al Ahli Doha','Qatar SC','Umm Salal','Al Shamal'],
  'Emiratos Árabes Unidos':['Al-Wasl','Al Ain','Shabab Al Ahli','Al Jazira','Al-Wahda Abu Dhabi','Sharjah','Al Nasr Dubai'],
  'Irán':['Persepolis','Esteghlal','Sepahan','Tractor'],
  'Uzbekistán':['Pakhtakor','Nasaf'],
  'Turkmenistán':['Arkadag'],
  'Japón':['Gamba Osaka','Vissel Kobe','Yokohama F. Marinos','Kawasaki Frontale','Urawa Red Diamonds','Kashima Antlers','Sanfrecce Hiroshima','Cerezo Osaka',
    'Machida Zelvia','Kashiwa Reysol','Nagoya Grampus','FC Tokyo'],
  'Corea del Sur':['Ulsan HD','Jeonbuk Hyundai','Pohang Steelers','FC Seoul'],
  'China':['Shanghai Port','Shandong Taishan'],
  'Tailandia':['Buriram United','Bangkok United'],
  'Malasia':['Johor Darul Ta\'zim'],
  'Australia':['Melbourne City','Sydney'],

  'Brasil':['Flamengo','Palmeiras','Corinthians','São Paulo','Santos','Fluminense','Botafogo','Atlético Mineiro','Internacional','Grêmio','Cruzeiro','Vasco da Gama'],
  'Argentina':['Boca Juniors','River Plate','Racing Club','Independiente','San Lorenzo','Estudiantes'],
  'Colombia':['Atlético Nacional','Millonarios','Junior'],
  'Uruguay':['Peñarol'],
  'Chile':['Colo-Colo','Universidad de Chile'],
  'Ecuador':['LDU Quito'],
};
