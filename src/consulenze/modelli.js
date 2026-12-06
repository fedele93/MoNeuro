// =====================================================================
//  Consulenze: modelli per scenario e frasi rapide.
//
//  Questo file contiene SOLO testi, pensati per essere corretti a mano:
//  - SCENARI: per ogni tipo di consulenza un promemoria di cosa chiedere
//    e guardare, le schede del prontuario collegate e gli schemi del sito;
//  - FRASI_EON: frasi dell'esame obiettivo neurologico normale, da
//    inserire con un tocco e poi modificare;
//  - FRASI_INDICAZIONI: chiusure ricorrenti.
//  Sono promemoria, non protocolli: decide sempre il medico.
//
//  "prontuario": identificativi delle schede del prontuario (pagina presa da
//  Neurologia per schemi e inclusa nell'app: si apre direttamente sulla scheda,
//  prontuario.html#identificativo).
//  "schemi": pagine del sito Neurologia per schemi, con percorso dalla sua radice.
// =====================================================================

export const SCENARI = [
  {
    id: 'ictus', nome: 'Deficit focale acuto / ictus / TIA',
    promemoria: [
      'Ora di esordio o ultimo momento in cui era nella norma; chi ha assistito',
      'Deficit: forza, sensibilità, linguaggio, campo visivo, coordinazione; andamento (stabile, fluttuante, regredito)',
      'Anticoagulanti o antiaggreganti (quale, ultima assunzione), glicemia capillare, PA',
      'Fattori di rischio vascolare, FA nota, eventi o interventi recenti, traumi',
      'NIHSS; autonomia prima dell\'evento (mRS)',
      'Imaging già eseguito e referto (TC, angio-TC, perfusione)',
    ],
    prontuario: [['trombolisi', 'Trombolisi'], ['ictus-tia', 'Ictus/TIA non trombolisato'], ['doac-fa', 'DOAC dopo ictus'], ['emorragia', 'Emorragia cerebrale']],
    schemi: [['Schemi1/ictus_pocket_guide.html', 'Ictus: guida tascabile'], ['flowcharts/ictus_acuto.html', 'Flowchart ictus acuto']],
  },
  {
    id: 'crisi', nome: 'Crisi epilettica / perdita di coscienza',
    promemoria: [
      'Cosa stava facendo; fattori scatenanti (ortostatismo, dolore, emozione, minzione, tosse, privazione di sonno, alcol)',
      'Testimoni: come è iniziata, durata, movimenti, colorito, respiro',
      'Prodromi: sensazione di svenimento, sudorazione, annebbiamento visivo oppure aura',
      'Morsus (laterale o di punta), rilascio sfinterico, traumi nella caduta',
      'Dopo l\'evento: confusione, deficit focali transitori, tempo di recupero',
      'Episodi precedenti; epilessia nota e aderenza alla terapia; farmaci che abbassano la soglia',
      'Recupero completo? Se resta rallentato o afasico pensare a uno stato epilettico non convulsivo',
    ],
    prontuario: [['prima-crisi', 'Prima crisi, crisi vs sincope'], ['stato-epilettico', 'Stato epilettico'], ['crisi-lesione', 'Crisi in lesione espansiva'], ['antiepilettici', 'Antiepilettici: dosi']],
    schemi: [['Schemi1/stato_epilettico.html', 'Stato epilettico']],
  },
  {
    id: 'cefalea', nome: 'Cefalea',
    promemoria: [
      'Esordio (a rombo di tuono?), durata, sede, qualità, intensità, andamento',
      'Cefalea nota oppure nuova o diversa dal solito',
      'Sintomi associati: nausea, foto/fonofobia, aura, segni autonomici, febbre, rigidità nucale',
      'Campanelli d\'allarme: età oltre 50 anni, peggioramento progressivo, deficit focali, gravidanza o puerperio, immunodepressione, neoplasia, trauma, anticoagulanti',
      'Farmaci assunti per l\'attacco e loro frequenza (uso eccessivo?)',
      'Fondo oculare se disponibile; PA',
    ],
    prontuario: [['emicrania-ps', 'Emicrania in PS'], ['grappolo', 'Cefalea a grappolo'], ['horton', 'Cefalea nuova oltre i 50 anni'], ['tvc', 'Trombosi venosa cerebrale']],
    schemi: [],
  },
  {
    id: 'vertigine', nome: 'Vertigine / instabilità',
    promemoria: [
      'Vertigine rotatoria o instabilità; esordio, durata, episodi precedenti',
      'Scatenata dai movimenti del capo o spontanea; nausea e vomito',
      'Ipoacusia, acufeni, otalgia',
      'Nistagmo (direzione, cambia con lo sguardo?), test di rotazione del capo, deviazione verticale',
      'Altri segni del tronco o del cervelletto: diplopia, disartria, disfagia, dismetria, atassia della marcia',
      'Fattori di rischio vascolare',
    ],
    prontuario: [['vertigine', 'Vertigine acuta']],
    schemi: [],
  },
  {
    id: 'confusione', nome: 'Stato confusionale / alterazione della coscienza',
    promemoria: [
      'Com\'era prima (autonomia, decadimento cognitivo noto); esordio e fluttuazioni',
      'Febbre, infezioni, dolore, ritenzione urinaria, stipsi, disidratazione',
      'Farmaci introdotti o sospesi di recente; alcol e sostanze',
      'Glicemia, elettroliti, funzione renale ed epatica, ammonio, emogasanalisi',
      'Attenzione, orientamento, linguaggio; segni focali; segni meningei; mioclonie, asterixis',
      'Possibile stato epilettico non convulsivo?',
    ],
    prontuario: [['delirium', 'Delirium e agitazione'], ['encefalite', 'Encefalite erpetica'], ['meningite', 'Meningite batterica'], ['alcol', 'Astinenza alcolica e Wernicke']],
    schemi: [],
  },
  {
    id: 'facciale', nome: 'Deficit del nervo facciale',
    promemoria: [
      'Esordio e progressione; interessamento della fronte (periferico) o solo della parte inferiore del volto (centrale)',
      'Chiusura dell\'occhio, fenomeno di Bell; gusto, iperacusia, lacrimazione',
      'Dolore retroauricolare, vescicole nel condotto o sul padiglione',
      'Altri nervi cranici e deficit agli arti',
      'Diabete, gravidanza, punture di zecca, traumi, patologia dell\'orecchio',
    ],
    prontuario: [['bell', 'Paralisi di Bell']],
    schemi: [],
  },
  {
    id: 'visione', nome: 'Diplopia / disturbo visivo',
    promemoria: [
      'Monoculare o binoculare; orizzontale, verticale, obliqua; costante o variabile nella giornata',
      'Dolore oculare o ai movimenti; calo visivo, alterata visione dei colori',
      'Pupille (anisocoria, riflessi), ptosi, motilità oculare, campo visivo',
      'Cefalea, claudicatio mandibolare, sintomi sistemici oltre i 50 anni',
      'Affaticabilità, disfagia, disfonia',
    ],
    prontuario: [['oculomotori', 'Diplopia acuta'], ['neurite-ottica', 'Neurite ottica'], ['amaurosi', 'Perdita visiva monoculare'], ['miastenia', 'Miastenia']],
    schemi: [],
  },
  {
    id: 'forza', nome: 'Ipostenia / disturbo sensitivo / rachide',
    promemoria: [
      'Distribuzione (un arto, emilato, paraparesi, tetraparesi, prossimale o distale) e tempo di evoluzione',
      'Livello sensitivo, parestesie, dolore rachideo o radicolare',
      'Sfinteri: ritenzione o incontinenza, anestesia a sella',
      'Riflessi (assenti o vivaci), segno di Babinski, tono',
      'Respiro, deglutizione, fonazione; infezioni o vaccinazioni recenti',
      'Traumi, neoplasie, febbre, anticoagulanti',
    ],
    prontuario: [['midollo', 'Mielopatia acuta'], ['gbs', 'Guillain-Barré'], ['miastenia', 'Miastenia'], ['lombosciatalgia', 'Lombosciatalgia'], ['dolore-neuropatico', 'Dolore neuropatico']],
    schemi: [['Schemi1/urgenze_neuromuscolari.html', 'Urgenze neuromuscolari'], ['Schemi1/radici_nervi_muscoli.html', 'Radici, nervi e muscoli']],
  },
  {
    id: 'sm', nome: 'Sclerosi multipla: sospetta ricaduta',
    promemoria: [
      'Sintomo nuovo o peggiorato, da almeno 24-48 ore',
      'Escludere una pseudo-ricaduta: febbre, infezione urinaria o respiratoria, caldo, stress',
      'Terapia modificante il decorso in corso e ultima somministrazione',
      'Ultima RM e ultimo bolo steroideo; tolleranza allo steroide',
      'Glicemia, PA, esame urine',
    ],
    prontuario: [['ricaduta-sm', 'Ricaduta di SM'], ['kit-steroidi', 'Supporto allo steroide']],
    schemi: [],
  },
  {
    id: 'movimento', nome: 'Disturbo del movimento',
    promemoria: [
      'Esordio acuto o progressivo; tremore, rigidità, bradicinesia, distonia, discinesie',
      'Farmaci: neurolettici, antiemetici, sospensione o riduzione della terapia dopaminergica',
      'Febbre, rigidità marcata, alterazione della coscienza, CPK',
      'Deglutizione e possibilità di assumere la terapia per bocca',
      'Cadute, ipotensione ortostatica, allucinazioni',
    ],
    prontuario: [['parkinson', 'Parkinson all\'esordio'], ['parkinson-ricovero', 'Parkinsoniano ricoverato'], ['distonia-acuta', 'Distonia acuta da farmaci'], ['ipertermia-farmaci', 'Sindrome neurolettica maligna']],
    schemi: [['Schemi1/diagnosipd.html', 'Diagnosi di malattia di Parkinson'], ['flowcharts/tremore.html', 'Approccio al tremore']],
  },
  {
    id: 'altro', nome: 'Altro', promemoria: [],
    prontuario: [['trigemino', 'Nevralgia trigeminale'], ['panico', 'Attacco di panico'], ['ipertensione-endocranica', 'Ipertensione endocranica']],
    schemi: [],
  },
]

/** frasi dell'esame obiettivo neurologico NORMALE: si inseriscono e poi si correggono */
export const FRASI_EON = [
  'vigile, orientato S/T',
  'eloquio fluente, comprende ed esegue ordini semplici e complessi',
  'capo mobile, non segni meningei',
  'nervi cranici indenni',
  'non deficit di forza ai 4 arti nelle prove antigravitarie',
  'non deficit della sensibilità superficiale',
  'prove di coordinazione eseguite correttamente',
  'ROT normoevocabili e simmetrici, RCP in flessione bilateralmente',
  'stazione eretta e deambulazione possibili senza appoggio',
  'non segni neurologici a focolaio in atto',
]

export const FRASI_INDICAZIONI = [
  'Eventuale rivalutazione neurologica ad esami espletati.',
  'Non indicazioni neurologiche urgenti.',
  'Rivalutazione neurologica in caso di peggioramento o comparsa di nuovi sintomi.',
  'Monitoraggio di PA e glicemia.',
]

export const PROVENIENZE = ['PS', 'Medicina', 'Cardiologia', 'Rianimazione', 'Chirurgia', 'Ortopedia', 'Geriatria', 'Oncologia']
