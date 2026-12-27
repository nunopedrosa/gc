export const LANGUAGES = [
  { code: 'en', flag: '🇬🇧', name: 'English' },
  { code: 'pt-PT', flag: '🇵🇹', name: 'Português (Portugal)' },
];

const MESSAGES = {
  en: {
    'app.title': 'Reverse Geocache Helper',
    'app.subtitle': 'Triangulate from distance circles',
    'meta.description':
      'Triangulate a location from distance circles — a smarter reverse geocaching helper.',
    'sidebar.label': 'Reverse geocaching tools',
    'map.label': 'Interactive map',
    'map.street': 'Street map',
    'map.satellite': 'Satellite',
    'map.unavailable': 'The map library could not be loaded. Check your internet connection and reload.',

    'header.myLocation': 'My location',
    'header.myLocationTitle': 'Center the map on your current location',
    'header.fitMap': 'Fit map',
    'header.fitMapTitle': 'Fit all circles and points on the map',
    'settings.open': 'Settings',
    'language.label': 'Language: %{language}',

    'point.title': 'Point',
    'point.clickMap': 'Click map to pick',
    'point.coordinate': 'Coordinate',
    'point.coordinatePlaceholder': 'e.g. 43.397, -3.96685',
    'point.latitude': 'Latitude',
    'point.longitude': 'Longitude',
    'point.radius': 'Radius (m)',
    'point.dmm': 'DMM',
    'point.dms': 'DMS',
    'point.copy': 'Copy',
    'point.copyDmmAria': 'Copy DMM coordinates',
    'point.copyDmsAria': 'Copy DMS coordinates',
    'point.formatsAria': 'Selected point coordinate formats',
    'point.nav': 'Nav',
    'point.navTitle': 'Go to in Apple Maps',
    'point.add': 'Add circle',
    'point.update': 'Update',
    'point.updateAria': 'Update circle',
    'point.cancel': 'Cancel',
    'point.hint': 'Paste DD/DMM/DMS coordinates or click the map to pick a point.',
    'point.hintEditing': 'Editing — adjust the point or radius, then click Update.',

    'circles.title': 'Circles',
    'circles.clearAll': 'Clear all',
    'circles.empty': 'No circles yet. Pick a point, enter a distance, and add one.',
    'circles.circle': 'Circle %{number}',
    'circles.metaEnabled': 'r = %{radius} m',
    'circles.metaExcluded': 'r = %{radius} m · excluded',
    'circles.tooltip': 'Circle %{number} · r = %{radius} m',
    'circles.zoomTitle': 'Zoom to circle',
    'circles.zoomAria': 'Zoom to circle %{number}',
    'circles.excludeTitle': 'Exclude from solution',
    'circles.includeTitle': 'Include in solution',
    'circles.excludeAria': 'Exclude circle %{number}',
    'circles.includeAria': 'Include circle %{number}',
    'circles.editTitle': 'Edit circle',
    'circles.editAria': 'Edit circle %{number}',
    'circles.deleteTitle': 'Delete circle',
    'circles.deleteAria': 'Delete circle %{number}',
    'circles.clearConfirm': 'Remove all %{count} circles?',
    'circles.dataSummary': 'Import / export circle text',
    'circles.dataHint':
      'Quick circle list only: one lat,lng,radius entry per line (or separated by ;). DMM coordinates work too. For a complete backup including preferences, use Settings → Data and backups.',
    'circles.dataTextareaAria': 'Circles in lat,lng,radius format',
    'circles.apply': 'Apply',
    'circles.copyText': 'Copy text',
    'circles.copyLink': 'Copy link',

    'solution.title': 'Solution',
    'solution.oneCircle': '1 circle',
    'solution.nCircles': '%{count} circles',
    'solution.empty': 'Add at least two circles to calculate the best-fit location.',
    'solution.needOneMore':
      'Add one more circle (or include a hidden one) to calculate a solution.',
    'solution.failed': 'Could not calculate a solution from these circles.',
    'solution.rms': 'RMS %{value}',
    'solution.detail': 'max %{max} · %{count} circles',
    'solution.dd': 'DD',
    'solution.formatsAria': 'Solution coordinate formats',
    'solution.copyDmmAria': 'Copy solution in DMM',
    'solution.copyDmsAria': 'Copy solution in DMS',
    'solution.copyDdAria': 'Copy solution in decimal degrees',
    'solution.center': 'Center on map',
    'solution.residuals': 'Residuals',
    'solution.residualOn': 'on circle',
    'solution.residualOutside': '%{distance} outside',
    'solution.residualInside': '%{distance} inside',
    'solution.altOne':
      'Another location also fits these circles — marked with “?” on the map.',
    'solution.altMany':
      '%{count} other locations also fit these circles — marked with “?” on the map.',

    'toast.pointCopied': '%{format} coordinates copied',
    'toast.solutionCopied': 'Solution %{format} copied',
    'toast.circleTextCopied': 'Circle text copied',
    'toast.shareLinkCopied': 'Share link copied',
    'toast.clipboardFailed': 'Could not copy to the clipboard.',
    'toast.circleAdded': 'Circle added',
    'toast.circleUpdated': 'Circle updated',
    'toast.circleRemoved': 'Circle removed',
    'toast.allCleared': 'All circles cleared',
    'toast.pickPointFirst':
      'Pick a point on the map or enter coordinates first.',
    'toast.radiusInvalid': 'Enter a radius greater than 0.',
    'toast.nothingToCopy': 'Nothing to copy yet.',
    'toast.addCircleForLink': 'Add a circle to create a shareable link.',
    'toast.loadedOne': 'Loaded 1 circle',
    'toast.loadedMany': 'Loaded %{count} circles',
    'toast.clearedAll': 'Cleared all circles',
    'toast.circlesSaveFailed': 'Could not save circles in this browser.',
    'toast.locationCentered': 'Centered on your location',
    'toast.locationUnsupported':
      'Geolocation is not supported by this browser.',
    'toast.locationDenied': 'Location permission was denied.',
    'toast.locationUnavailable': 'Location is unavailable right now.',
    'toast.locationTimeout': 'The location request timed out.',
    'toast.locationFailed': 'Could not get your location.',
    'toast.fitNothing':
      'Nothing to fit yet — add a circle or pick a point.',
    'toast.languageSaveFailed':
      'Could not save the language preference; it applies for this session only.',
    'toast.backupImported': 'Backup imported.',
    'toast.backupExported': 'Backup export started.',

    'geo.mustBeText': 'Coordinates must be text',
    'geo.enterCoordinates': 'Enter coordinates',
    'geo.missingValue': 'Missing coordinate value',
    'geo.unexpectedText': 'Unexpected text in coordinate "%{raw}"',
    'geo.invalidCharacters': 'Invalid characters in coordinate "%{raw}"',
    'geo.invalidMinus': 'Invalid minus sign in coordinate',
    'geo.tooManyNumbers': 'Too many numbers in coordinate',
    'geo.invalidNumber': 'Invalid number in coordinate',
    'geo.negativeMinutes': 'Minutes and seconds cannot be negative',
    'geo.minutesRange': 'Minutes and seconds must be less than 60',
    'geo.invalidHemisphere': 'Invalid hemisphere',
    'geo.hemisphereConflict': 'Hemisphere conflicts with a negative sign',
    'geo.expectedLat': 'Expected a latitude, got hemisphere %{hemi}',
    'geo.expectedLng': 'Expected a longitude, got hemisphere %{hemi}',
    'geo.latRange': 'Latitude must be between -90 and 90',
    'geo.lngRange': 'Longitude must be between -180 and 180',
    'geo.couldNotParse': 'Could not parse coordinates',
    'geo.expectedOneLatLng': 'Expected one latitude and one longitude',
    'geo.circleExpected': 'expected "lat,lng,radius"',
    'geo.circleInvalidRadius': 'invalid radius "%{value}"',
    'geo.circleRadiusPositive': 'radius must be greater than 0',
    'geo.entry': 'Entry %{index}: %{message}',
    'errors.invalidCoordinate': 'Could not parse coordinates',

    'settings.title': 'Settings',
    'settings.close': 'Close settings',
    'settings.languageTitle': 'Language',
    'settings.languageLabel': 'Interface language',
    'settings.languageHint':
      'Changes take effect immediately and are saved on this device.',
    'settings.languageSaveFailed':
      'Could not save the language preference; it applies for this session only.',
    'settings.dataTitle': 'Data and backups',
    'settings.dataHint':
      'Circles are stored in this browser on this device and can be lost if site data is cleared. Export a complete backup before clearing site data or moving to another device. The quick text export in Circles contains circles only; this backup also includes preferences.',
    'settings.exportBackup': 'Export backup',
    'settings.importBackup': 'Import backup',
    'settings.noExport': 'No complete backup exported on this device yet.',
    'settings.lastExported': 'Exported %{date}',
    'settings.noChangesSince': 'No changes since the last export.',
    'settings.changesSince': 'Changes since the last export.',
    'settings.backupTooLarge':
      'The backup file is too large (maximum %{size}).',
    'settings.backupReadFailed': 'Could not read the backup file.',
    'settings.backupInvalidJson': 'The backup file is not valid JSON.',
    'settings.backupInvalidApp':
      'This file is not a Reverse Geocache Helper backup.',
    'settings.backupUnsupportedSchema':
      'Unsupported backup version (%{schema}).',
    'settings.backupInvalidCircles': 'Backup circles are missing or invalid.',
    'settings.backupTooManyCircles':
      'Backup contains too many circles (maximum %{max}).',
    'settings.backupCircleError': 'Circle %{index}: %{message}',
    'settings.backupInvalidPrefs': 'Backup preferences are invalid.',
    'settings.backupInvalidLanguage':
      'Unsupported language in backup: %{value}.',
    'settings.backupDuplicateId': 'Duplicate circle ID in backup.',
    'settings.backupInvalidId': 'Invalid circle ID.',
    'settings.backupInvalidLat': 'Invalid latitude.',
    'settings.backupInvalidLatLng': 'Invalid latitude or longitude.',
    'settings.backupInvalidCircle': 'Invalid circle entry.',
    'settings.backupInvalidLng': 'Invalid longitude.',
    'settings.backupInvalidRadius': 'Invalid radius.',
    'settings.backupInvalidColor': 'Invalid color.',
    'settings.backupInvalidEnabled': 'Invalid included flag.',
    'settings.previewTitle': 'Import preview',
    'settings.previewFile': 'File: %{name}',
    'settings.previewSummary': '%{count} circles in backup (%{enabled} included).',
    'settings.previewSummaryOne': '1 circle in backup (%{enabled} included).',
    'settings.previewMode': 'Import mode',
    'settings.modeReplace': 'Replace current circles',
    'settings.modeMerge': 'Merge with current circles',
    'settings.previewReplaceNote': 'This will remove all %{count} current circles.',
    'settings.previewMergeNote':
      '%{fresh} new circles will be added; %{duplicates} duplicate(s) will be skipped.',
    'settings.previewMergeNoteOne':
      '1 new circle will be added; %{duplicates} duplicate(s) will be skipped.',
    'settings.previewMergeNoteNone':
      'No new circles will be added; %{duplicates} duplicate(s) will be skipped.',
    'settings.restorePrefs': 'Restore preferences from backup',
    'settings.prefsNone':
      'This backup contains no preferences; current preferences will be kept.',
    'settings.prefsSame': 'Preferences unchanged (%{language}).',
    'settings.prefsKept': 'Current preferences will be kept.',
    'settings.moreErrors': '(%{count} more errors)',
    'settings.prefsChange': 'Language: %{from} → %{to}',
    'settings.confirmImport': 'Import backup',
    'settings.cancel': 'Cancel',
    'settings.importFailedSave':
      'Could not save the imported backup. Existing data was kept.',
    'settings.importSuccess': 'Backup imported.',
    'settings.installTitle': 'Installation and offline help',
    'settings.install': 'Install app',
    'settings.installed': 'The app is installed on this device.',
    'settings.installIos':
      'On iPhone or iPad, tap Share and then Add to Home Screen.',
    'settings.installAvailable':
      'Install this app for quick access and offline use.',
    'settings.installHelp':
      'Use your browser menu to install, or on iPhone/iPad tap Share and Add to Home Screen.',
    'settings.installUnavailable':
      'Install prompt is not available in this browser. Use the browser menu to install or add to Home Screen.',
    'settings.installDismissed': 'Installation was dismissed.',
    'settings.installAccepted': 'App installed.',
    'settings.installFailed': 'Could not start installation.',
    'settings.offlineReady':
      'Offline ready: the app shell is cached on this device.',
    'settings.offlineNotReady':
      'Not ready offline yet: some app files are still missing from the cache.',
    'settings.offlineChecking': 'Checking offline cache…',
    'settings.offlineUnsupported':
      'Offline cache is unavailable because service workers are not supported here.',
    'settings.offlineException':
      'Offline use needs an initial online visit so the app shell and map library can be cached. Unviewed map tiles still need a connection.',
    'settings.online': 'Connection: online',
    'settings.offline': 'Connection: offline',
    'settings.updatesTitle': 'Updates',
    'settings.checkUpdates': 'Check for updates',
    'settings.updateApp': 'Update app',
    'settings.updateChecking': 'Checking for updates…',
    'settings.updateAvailable': 'An update is ready to install.',
    'settings.updateCurrent': 'The app is up to date.',
    'settings.updateOffline': 'Cannot check for updates while offline.',
    'settings.updateFailed': 'Could not check for updates.',
    'settings.updateApplying': 'Updating the app…',
    'settings.updateUnsupported':
      'Updates are not available because service workers are not supported here.',
    'settings.updateBlockedEditing':
      'Finish entering the coordinate before updating the app.',
    'settings.helpTitle': 'Help and privacy',
    'settings.helpPrivacy':
      'Everything runs in your browser. Circles and preferences stay on this device; nothing is uploaded. Share links encode circles in the URL fragment, so share them only with people you trust. Map tiles and the Leaflet library are requested from external providers when online.',
    'settings.diagnosticsHint':
      'Technical diagnostics exclude circles, coordinates and personal data.',
    'settings.copyDiagnostics': 'Copy diagnostics',
    'settings.diagnosticsAria': 'Technical diagnostics',
    'settings.diagnosticsCopied': 'Diagnostics copied.',
    'settings.diagnosticsCopyFailed':
      'Could not copy automatically; select the text below to copy it.',
    'settings.version': 'Version %{version}',
    'diagnostics.title': 'Reverse Geocache Helper %{version} (build %{build})',
    'diagnostics.browser': 'Browser: %{value}',
    'diagnostics.language': 'Language: %{value}',
    'diagnostics.online': 'Online: %{value}',
    'diagnostics.onlineYes': 'yes',
    'diagnostics.onlineNo': 'no',
    'diagnostics.swSupported': 'Service worker supported: %{value}',
    'diagnostics.swControlled': 'Service worker controlled: %{value}',
    'diagnostics.offlineReady': 'Offline cache ready: %{value}',
    'diagnostics.installed': 'Installed: %{value}',
    'diagnostics.yes': 'yes',
    'diagnostics.no': 'no',
  },

  'pt-PT': {
    'app.title': 'Auxiliar de Geocaching Inverso',
    'app.subtitle': 'Triangulação por círculos de distância',
    'meta.description':
      'Triangule uma localização a partir de círculos de distância — um auxiliar de geocaching inverso mais completo.',
    'sidebar.label': 'Ferramentas de geocaching inverso',
    'map.label': 'Mapa interativo',
    'map.street': 'Mapa de ruas',
    'map.satellite': 'Satélite',
    'map.unavailable': 'Não foi possível carregar a biblioteca do mapa. Verifique a ligação à Internet e recarregue.',

    'header.myLocation': 'A minha localização',
    'header.myLocationTitle': 'Centrar o mapa na sua localização atual',
    'header.fitMap': 'Ajustar mapa',
    'header.fitMapTitle': 'Ajustar o mapa a todos os círculos e pontos',
    'settings.open': 'Definições',
    'language.label': 'Idioma: %{language}',

    'point.title': 'Ponto',
    'point.clickMap': 'Clique no mapa para escolher',
    'point.coordinate': 'Coordenada',
    'point.coordinatePlaceholder': 'ex.: 43.397, -3.96685',
    'point.latitude': 'Latitude',
    'point.longitude': 'Longitude',
    'point.radius': 'Raio (m)',
    'point.dmm': 'DMM',
    'point.dms': 'DMS',
    'point.copy': 'Copiar',
    'point.copyDmmAria': 'Copiar coordenadas DMM',
    'point.copyDmsAria': 'Copiar coordenadas DMS',
    'point.formatsAria': 'Formatos de coordenadas do ponto selecionado',
    'point.nav': 'Ir',
    'point.navTitle': 'Abrir no Apple Maps',
    'point.add': 'Adicionar círculo',
    'point.update': 'Atualizar',
    'point.updateAria': 'Atualizar círculo',
    'point.cancel': 'Cancelar',
    'point.hint':
      'Cole coordenadas DD/DMM/DMS ou clique no mapa para escolher um ponto.',
    'point.hintEditing':
      'A editar — ajuste o ponto ou o raio e clique em Atualizar.',

    'circles.title': 'Círculos',
    'circles.clearAll': 'Limpar tudo',
    'circles.empty':
      'Ainda não há círculos. Escolha um ponto, introduza uma distância e adicione um.',
    'circles.circle': 'Círculo %{number}',
    'circles.metaEnabled': 'r = %{radius} m',
    'circles.metaExcluded': 'r = %{radius} m · excluído',
    'circles.tooltip': 'Círculo %{number} · r = %{radius} m',
    'circles.zoomTitle': 'Ampliar para o círculo',
    'circles.zoomAria': 'Ampliar para o círculo %{number}',
    'circles.excludeTitle': 'Excluir da solução',
    'circles.includeTitle': 'Incluir na solução',
    'circles.excludeAria': 'Excluir círculo %{number}',
    'circles.includeAria': 'Incluir círculo %{number}',
    'circles.editTitle': 'Editar círculo',
    'circles.editAria': 'Editar círculo %{number}',
    'circles.deleteTitle': 'Eliminar círculo',
    'circles.deleteAria': 'Eliminar círculo %{number}',
    'circles.clearConfirm': 'Remover todos os %{count} círculos?',
    'circles.dataSummary': 'Importar / exportar texto dos círculos',
    'circles.dataHint':
      'Apenas lista rápida de círculos: uma entrada lat,lng,radius por linha (ou separada por ;). Coordenadas DMM também funcionam. Para uma cópia de segurança completa com preferências, use Definições → Dados e cópias de segurança.',
    'circles.dataTextareaAria': 'Círculos no formato lat,lng,radius',
    'circles.apply': 'Aplicar',
    'circles.copyText': 'Copiar texto',
    'circles.copyLink': 'Copiar ligação',

    'solution.title': 'Solução',
    'solution.oneCircle': '1 círculo',
    'solution.nCircles': '%{count} círculos',
    'solution.empty':
      'Adicione pelo menos dois círculos para calcular a melhor localização.',
    'solution.needOneMore':
      'Adicione mais um círculo (ou inclua um oculto) para calcular uma solução.',
    'solution.failed': 'Não foi possível calcular uma solução com estes círculos.',
    'solution.rms': 'RMS %{value}',
    'solution.detail': 'máx. %{max} · %{count} círculos',
    'solution.dd': 'DD',
    'solution.formatsAria': 'Formatos de coordenadas da solução',
    'solution.copyDmmAria': 'Copiar solução em DMM',
    'solution.copyDmsAria': 'Copiar solução em DMS',
    'solution.copyDdAria': 'Copiar solução em graus decimais',
    'solution.center': 'Centrar no mapa',
    'solution.residuals': 'Resíduos',
    'solution.residualOn': 'no círculo',
    'solution.residualOutside': '%{distance} fora',
    'solution.residualInside': '%{distance} dentro',
    'solution.altOne':
      'Outra localização também se ajusta a estes círculos — marcada com «?» no mapa.',
    'solution.altMany':
      '%{count} outras localizações também se ajustam a estes círculos — marcadas com «?» no mapa.',

    'toast.pointCopied': 'Coordenadas %{format} copiadas',
    'toast.solutionCopied': 'Solução %{format} copiada',
    'toast.circleTextCopied': 'Texto dos círculos copiado',
    'toast.shareLinkCopied': 'Ligação de partilha copiada',
    'toast.clipboardFailed':
      'Não foi possível copiar para a área de transferência.',
    'toast.circleAdded': 'Círculo adicionado',
    'toast.circleUpdated': 'Círculo atualizado',
    'toast.circleRemoved': 'Círculo eliminado',
    'toast.allCleared': 'Todos os círculos foram limpos',
    'toast.pickPointFirst':
      'Escolha primeiro um ponto no mapa ou introduza coordenadas.',
    'toast.radiusInvalid': 'Introduza um raio superior a 0.',
    'toast.nothingToCopy': 'Ainda não há nada para copiar.',
    'toast.addCircleForLink':
      'Adicione um círculo para criar uma ligação de partilha.',
    'toast.loadedOne': '1 círculo carregado',
    'toast.loadedMany': '%{count} círculos carregados',
    'toast.clearedAll': 'Todos os círculos foram limpos',
    'toast.circlesSaveFailed':
      'Não foi possível guardar os círculos neste navegador.',
    'toast.locationCentered': 'Centrado na sua localização',
    'toast.locationUnsupported':
      'A geolocalização não é suportada por este navegador.',
    'toast.locationDenied': 'A permissão de localização foi negada.',
    'toast.locationUnavailable':
      'A localização não está disponível neste momento.',
    'toast.locationTimeout': 'O pedido de localização excedeu o tempo limite.',
    'toast.locationFailed': 'Não foi possível obter a sua localização.',
    'toast.fitNothing':
      'Ainda não há nada para ajustar — adicione um círculo ou escolha um ponto.',
    'toast.languageSaveFailed':
      'Não foi possível guardar a preferência de idioma; aplica-se apenas nesta sessão.',
    'toast.backupImported': 'Cópia de segurança importada.',
    'toast.backupExported': 'Exportação da cópia de segurança iniciada.',

    'geo.mustBeText': 'As coordenadas têm de ser texto',
    'geo.enterCoordinates': 'Introduza coordenadas',
    'geo.missingValue': 'Falta o valor da coordenada',
    'geo.unexpectedText': 'Texto inesperado na coordenada "%{raw}"',
    'geo.invalidCharacters': 'Caracteres inválidos na coordenada "%{raw}"',
    'geo.invalidMinus': 'Sinal menos inválido na coordenada',
    'geo.tooManyNumbers': 'Demasiados números na coordenada',
    'geo.invalidNumber': 'Número inválido na coordenada',
    'geo.negativeMinutes': 'Os minutos e segundos não podem ser negativos',
    'geo.minutesRange': 'Os minutos e segundos têm de ser inferiores a 60',
    'geo.invalidHemisphere': 'Hemisfério inválido',
    'geo.hemisphereConflict': 'O hemisfério entra em conflito com um sinal negativo',
    'geo.expectedLat': 'Esperava-se uma latitude, mas veio o hemisfério %{hemi}',
    'geo.expectedLng': 'Esperava-se uma longitude, mas veio o hemisfério %{hemi}',
    'geo.latRange': 'A latitude tem de estar entre -90 e 90',
    'geo.lngRange': 'A longitude tem de estar entre -180 e 180',
    'geo.couldNotParse': 'Não foi possível interpretar as coordenadas',
    'geo.expectedOneLatLng': 'Esperava-se uma latitude e uma longitude',
    'geo.circleExpected': 'esperado "lat,lng,radius"',
    'geo.circleInvalidRadius': 'raio inválido "%{value}"',
    'geo.circleRadiusPositive': 'o raio tem de ser superior a 0',
    'geo.entry': 'Entrada %{index}: %{message}',
    'errors.invalidCoordinate': 'Não foi possível interpretar as coordenadas',

    'settings.title': 'Definições',
    'settings.close': 'Fechar definições',
    'settings.languageTitle': 'Idioma',
    'settings.languageLabel': 'Idioma da interface',
    'settings.languageHint':
      'As alterações aplicam-se imediatamente e são guardadas neste dispositivo.',
    'settings.languageSaveFailed':
      'Não foi possível guardar a preferência de idioma; aplica-se apenas nesta sessão.',
    'settings.dataTitle': 'Dados e cópias de segurança',
    'settings.dataHint':
      'Os círculos são guardados neste navegador, neste dispositivo, e podem perder-se se os dados do site forem limpos. Exporte uma cópia de segurança completa antes de limpar os dados do site ou de mudar de dispositivo. A exportação rápida de texto em Círculos contém apenas círculos; esta cópia de segurança inclui também preferências.',
    'settings.exportBackup': 'Exportar cópia de segurança',
    'settings.importBackup': 'Importar cópia de segurança',
    'settings.noExport':
      'Ainda não foi exportada nenhuma cópia de segurança completa neste dispositivo.',
    'settings.lastExported': 'Exportado em %{date}',
    'settings.noChangesSince': 'Sem alterações desde a última exportação.',
    'settings.changesSince': 'Existem alterações desde a última exportação.',
    'settings.backupTooLarge':
      'O ficheiro de cópia de segurança é demasiado grande (máximo %{size}).',
    'settings.backupReadFailed':
      'Não foi possível ler o ficheiro de cópia de segurança.',
    'settings.backupInvalidJson':
      'O ficheiro de cópia de segurança não é JSON válido.',
    'settings.backupInvalidApp':
      'Este ficheiro não é uma cópia de segurança do Auxiliar de Geocaching Inverso.',
    'settings.backupUnsupportedSchema':
      'Versão de cópia de segurança não suportada (%{schema}).',
    'settings.backupInvalidCircles':
      'Os círculos da cópia de segurança estão em falta ou são inválidos.',
    'settings.backupTooManyCircles':
      'A cópia de segurança contém demasiados círculos (máximo %{max}).',
    'settings.backupCircleError': 'Círculo %{index}: %{message}',
    'settings.backupInvalidPrefs':
      'As preferências da cópia de segurança são inválidas.',
    'settings.backupInvalidLanguage':
      'Idioma não suportado na cópia de segurança: %{value}.',
    'settings.backupDuplicateId':
      'ID de círculo duplicado na cópia de segurança.',
    'settings.backupInvalidId': 'ID de círculo inválido.',
    'settings.backupInvalidLat': 'Latitude inválida.',
    'settings.backupInvalidLatLng': 'Latitude ou longitude inválidas.',
    'settings.backupInvalidCircle': 'Entrada de círculo inválida.',
    'settings.backupInvalidLng': 'Longitude inválida.',
    'settings.backupInvalidRadius': 'Raio inválido.',
    'settings.backupInvalidColor': 'Cor inválida.',
    'settings.backupInvalidEnabled': 'Indicador de inclusão inválido.',
    'settings.previewTitle': 'Pré-visualização da importação',
    'settings.previewFile': 'Ficheiro: %{name}',
    'settings.previewSummary':
      '%{count} círculos na cópia de segurança (%{enabled} incluídos).',
    'settings.previewSummaryOne':
      '1 círculo na cópia de segurança (%{enabled} incluído).',
    'settings.previewMode': 'Modo de importação',
    'settings.modeReplace': 'Substituir os círculos atuais',
    'settings.modeMerge': 'Juntar aos círculos atuais',
    'settings.previewReplaceNote':
      'Isto removerá todos os %{count} círculos atuais.',
    'settings.previewMergeNote':
      '%{fresh} círculos novos serão adicionados; %{duplicates} duplicado(s) serão ignorados.',
    'settings.previewMergeNoteOne':
      '1 círculo novo será adicionado; %{duplicates} duplicado(s) serão ignorados.',
    'settings.previewMergeNoteNone':
      'Não serão adicionados círculos novos; %{duplicates} duplicado(s) serão ignorados.',
    'settings.restorePrefs':
      'Restaurar preferências da cópia de segurança',
    'settings.prefsNone':
      'Esta cópia de segurança não contém preferências; as preferências atuais serão mantidas.',
    'settings.prefsSame': 'Preferências sem alterações (%{language}).',
    'settings.prefsKept': 'As preferências atuais serão mantidas.',
    'settings.moreErrors': '(mais %{count} erros)',
    'settings.prefsChange': 'Idioma: %{from} → %{to}',
    'settings.confirmImport': 'Importar cópia de segurança',
    'settings.cancel': 'Cancelar',
    'settings.importFailedSave':
      'Não foi possível guardar a cópia de segurança importada. Os dados existentes foram mantidos.',
    'settings.importSuccess': 'Cópia de segurança importada.',
    'settings.installTitle': 'Instalação e utilização offline',
    'settings.install': 'Instalar aplicação',
    'settings.installed': 'A aplicação está instalada neste dispositivo.',
    'settings.installIos':
      'No iPhone ou iPad, toque em Partilhar e depois em Adicionar ao ecrã principal.',
    'settings.installAvailable':
      'Instale esta aplicação para acesso rápido e utilização offline.',
    'settings.installHelp':
      'Use o menu do navegador para instalar ou, no iPhone/iPad, toque em Partilhar e Adicionar ao ecrã principal.',
    'settings.installUnavailable':
      'A opção de instalação não está disponível neste navegador. Use o menu do navegador para instalar ou adicionar ao ecrã principal.',
    'settings.installDismissed': 'A instalação foi cancelada.',
    'settings.installAccepted': 'Aplicação instalada.',
    'settings.installFailed': 'Não foi possível iniciar a instalação.',
    'settings.offlineReady':
      'Pronto para offline: a estrutura da aplicação está em cache neste dispositivo.',
    'settings.offlineNotReady':
      'Ainda não está pronto para offline: faltam alguns ficheiros da aplicação na cache.',
    'settings.offlineChecking': 'A verificar a cache offline…',
    'settings.offlineUnsupported':
      'A cache offline não está disponível porque os service workers não são suportados aqui.',
    'settings.offlineException':
      'A utilização offline requer uma primeira visita online para guardar a estrutura da aplicação e a biblioteca do mapa. As áreas do mapa ainda não vistas continuam a precisar de ligação.',
    'settings.online': 'Ligação: online',
    'settings.offline': 'Ligação: offline',
    'settings.updatesTitle': 'Atualizações',
    'settings.checkUpdates': 'Procurar atualizações',
    'settings.updateApp': 'Atualizar aplicação',
    'settings.updateChecking': 'A procurar atualizações…',
    'settings.updateAvailable': 'Há uma atualização pronta a instalar.',
    'settings.updateCurrent': 'A aplicação está atualizada.',
    'settings.updateOffline': 'Não é possível procurar atualizações sem ligação.',
    'settings.updateFailed': 'Não foi possível procurar atualizações.',
    'settings.updateApplying': 'A atualizar a aplicação…',
    'settings.updateUnsupported':
      'As atualizações não estão disponíveis porque os service workers não são suportados aqui.',
    'settings.updateBlockedEditing':
      'Termine a introdução da coordenada antes de atualizar a aplicação.',
    'settings.helpTitle': 'Ajuda e privacidade',
    'settings.helpPrivacy':
      'Tudo é executado no seu navegador. Os círculos e as preferências ficam neste dispositivo; nada é enviado. As ligações de partilha codificam os círculos no fragmento do URL, pelo que só devem ser partilhadas com pessoas de confiança. Os mosaicos do mapa e a biblioteca Leaflet são pedidos a fornecedores externos quando existe ligação.',
    'settings.diagnosticsHint':
      'Os diagnósticos técnicos excluem círculos, coordenadas e dados pessoais.',
    'settings.copyDiagnostics': 'Copiar diagnósticos',
    'settings.diagnosticsAria': 'Diagnósticos técnicos',
    'settings.diagnosticsCopied': 'Diagnósticos copiados.',
    'settings.diagnosticsCopyFailed':
      'Não foi possível copiar automaticamente; selecione o texto abaixo para o copiar.',
    'settings.version': 'Versão %{version}',
    'diagnostics.title': 'Auxiliar de Geocaching Inverso %{version} (build %{build})',
    'diagnostics.browser': 'Navegador: %{value}',
    'diagnostics.language': 'Idioma: %{value}',
    'diagnostics.online': 'Ligação: %{value}',
    'diagnostics.onlineYes': 'sim',
    'diagnostics.onlineNo': 'não',
    'diagnostics.swSupported': 'Service worker suportado: %{value}',
    'diagnostics.swControlled': 'Service worker a controlar: %{value}',
    'diagnostics.offlineReady': 'Cache offline pronta: %{value}',
    'diagnostics.installed': 'Instalada: %{value}',
    'diagnostics.yes': 'sim',
    'diagnostics.no': 'não',
  },
};

let currentLanguage = 'en';

export function isSupportedLanguage(code) {
  return LANGUAGES.some(function (item) {
    return item.code === code;
  });
}

export function chooseLanguage(saved, browserLanguages) {
  if (saved && isSupportedLanguage(saved)) return saved;
  const list = Array.isArray(browserLanguages) ? browserLanguages : [];
  for (let i = 0; i < list.length; i += 1) {
    const value = String(list[i] || '').toLowerCase();
    if (value === 'pt' || value.indexOf('pt-') === 0) return 'pt-PT';
    if (value === 'en' || value.indexOf('en-') === 0) return 'en';
  }
  return 'en';
}

export function detectLanguage(saved) {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  let list = [];
  if (nav) {
    if (Array.isArray(nav.languages) && nav.languages.length) {
      list = nav.languages;
    } else if (nav.language) {
      list = [nav.language];
    }
  }
  return chooseLanguage(saved, list);
}

export function setLanguage(code) {
  currentLanguage = isSupportedLanguage(code) ? code : 'en';
  return currentLanguage;
}

export function getLanguage() {
  return currentLanguage;
}

export function catalogueKeys(code) {
  return Object.keys(MESSAGES[code] || {});
}

export function messageForTest(code, key) {
  const catalogue = MESSAGES[code] || {};
  return catalogue[key];
}

export function languageName(code) {
  const found = LANGUAGES.find(function (item) {
    return item.code === code;
  });
  return found ? found.name : 'English';
}

export function interpolate(template, vars) {
  if (!vars) return template;
  return String(template).replace(/%\{(\w+)\}/g, function (match, name) {
    if (Object.prototype.hasOwnProperty.call(vars, name) && vars[name] !== undefined) {
      return String(vars[name]);
    }
    return match;
  });
}

export function t(key, vars) {
  const catalogue = MESSAGES[currentLanguage] || MESSAGES.en;
  const template =
    Object.prototype.hasOwnProperty.call(catalogue, key)
      ? catalogue[key]
      : Object.prototype.hasOwnProperty.call(MESSAGES.en, key)
        ? MESSAGES.en[key]
        : key;
  return interpolate(template, vars);
}

export function translateDocument(root) {
  if (!root) return;
  root.querySelectorAll('[data-i18n]').forEach(function (element) {
    element.textContent = t(element.getAttribute('data-i18n'));
  });
  root.querySelectorAll('[data-i18n-aria-label]').forEach(function (element) {
    element.setAttribute('aria-label', t(element.getAttribute('data-i18n-aria-label')));
  });
  root.querySelectorAll('[data-i18n-title]').forEach(function (element) {
    element.setAttribute('title', t(element.getAttribute('data-i18n-title')));
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach(function (element) {
    element.setAttribute('placeholder', t(element.getAttribute('data-i18n-placeholder')));
  });
}

export function localizeError(error, fallbackKey) {
  if (!error) return t(fallbackKey || 'errors.invalidCoordinate');
  if (error.code === 'entry' && error.params && error.params.inner) {
    return t('geo.entry', {
      index: error.params.index,
      message: localizeError(error.params.inner, fallbackKey),
    });
  }
  if (error.code) {
    const key = 'geo.' + error.code;
    const translated = t(key, error.params || {});
    if (translated !== key) return translated;
  }
  if (typeof error.message === 'string' && error.message) return error.message;
  return t(fallbackKey || 'errors.invalidCoordinate');
}
