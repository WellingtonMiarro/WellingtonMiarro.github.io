<?php
declare(strict_types=1);

const RAIZ = __DIR__ . '/..';
const CAMPOS = ['grupo','tipo','titulo','autores','veiculo','detalhe','ano','data','doi','url','repo','resumo','destaque','status'];

function config(): array { static $c; return $c ??= require RAIZ . '/config.php'; }

function responder($dados, int $codigo = 200): never {
    http_response_code($codigo);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function falhar(string $msg, int $codigo = 400): never { responder(['erro' => $msg], $codigo); }

/** Banco SQLite: criado sozinho na primeira visita, com os dados iniciais. */
function bd(): PDO {
    static $bd;
    if ($bd) return $bd;
    if (!extension_loaded('pdo_sqlite')) falhar('A hospedagem precisa da extensão pdo_sqlite do PHP. Ative-a no painel da hospedagem.', 500);
    $pasta = RAIZ . '/dados';
    if (!is_writable($pasta)) falhar('A pasta "dados" precisa de permissão de escrita (755 ou 775).', 500);
    // O nome depende da chave secreta: mesmo sem .htaccess, ninguém adivinha o endereço do banco.
    $bd = new PDO("sqlite:$pasta/site-" . substr(hash('sha256', 'bd' . config()['chave']), 0, 24) . '.sqlite');
    $bd->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $bd->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $bd->exec('PRAGMA busy_timeout=5000');
    if (!$bd->query("SELECT 1 FROM sqlite_master WHERE name='opcoes'")->fetch()) criar($bd);
    return $bd;
}
function criar(PDO $bd): void {
    $bd->exec('BEGIN IMMEDIATE');
    if ($bd->query("SELECT 1 FROM sqlite_master WHERE name='opcoes'")->fetch()) { $bd->exec('COMMIT'); return; }
    $bd->exec("
      CREATE TABLE itens(id INTEGER PRIMARY KEY, grupo TEXT, tipo TEXT, titulo TEXT, autores TEXT DEFAULT '', veiculo TEXT DEFAULT '',
        detalhe TEXT DEFAULT '', ano INTEGER, data TEXT DEFAULT '', doi TEXT DEFAULT '', url TEXT DEFAULT '', repo TEXT DEFAULT '',
        resumo TEXT DEFAULT '', premios TEXT DEFAULT '[]', destaque INTEGER DEFAULT 0, status TEXT DEFAULT 'publicado',
        origem TEXT DEFAULT 'manual', chave TEXT UNIQUE, criado TEXT);
      CREATE TABLE posts(id INTEGER PRIMARY KEY, slug TEXT UNIQUE, titulo TEXT, resumo TEXT, conteudo TEXT, capa TEXT DEFAULT '', data TEXT, status TEXT);
      CREATE TABLE comentarios(id INTEGER PRIMARY KEY, post_id INTEGER, nome TEXT, vinculo TEXT, mensagem TEXT, status TEXT DEFAULT 'pendente',
        destaque INTEGER DEFAULT 0, ip TEXT, criado INTEGER);
      CREATE TABLE tentativas(ip TEXT, quando INTEGER);
      CREATE TABLE opcoes(nome TEXT PRIMARY KEY, valor TEXT);
    ");
    $ini = json_decode(file_get_contents(RAIZ . '/dados/inicial.json'), true);
    foreach ($ini['itens'] as $i) inserir_item($bd, $i + ['status' => 'publicado', 'origem' => 'inicial']);
    $p = $bd->prepare('INSERT INTO posts(slug,titulo,resumo,conteudo,capa,data,status) VALUES(?,?,?,?,?,?,?)');
    foreach ($ini['posts'] as $x) $p->execute([$x['slug'], $x['titulo'], $x['resumo'], $x['conteudo'], $x['capa'], $x['data'], $x['status']]);
    gravar_opcao('perfil', json_encode($ini['perfil'], JSON_UNESCAPED_UNICODE), $bd);
    gravar_opcao('auto_publicar', '1', $bd);
    gravar_opcao('criado', gmdate('Y-m-d'), $bd);
    $bd->exec('COMMIT');
}
function opcao(string $n, string $padrao = ''): string {
    $s = bd()->prepare('SELECT valor FROM opcoes WHERE nome=?'); $s->execute([$n]);
    $v = $s->fetchColumn(); return $v === false ? $padrao : (string)$v;
}
function gravar_opcao(string $n, string $v, ?PDO $bd = null): void {
    ($bd ?? bd())->prepare('INSERT OR REPLACE INTO opcoes VALUES(?,?)')->execute([$n, $v]);
}

function sem_acento(string $t): string {
    return strtr(mb_strtolower($t, 'UTF-8'), ['á'=>'a','à'=>'a','â'=>'a','ã'=>'a','ä'=>'a','é'=>'e','ê'=>'e','è'=>'e','í'=>'i','ó'=>'o','ô'=>'o','õ'=>'o','ö'=>'o','ú'=>'u','ü'=>'u','ç'=>'c','ñ'=>'n']);
}
/** Título reduzido a letras e números, para reconhecer a mesma obra vinda de fontes diferentes. */
function chave_titulo(string $grupo, string $t): string {
    return $grupo . ':' . substr(preg_replace('/[^a-z0-9]/', '', sem_acento($t)), 0, 60);
}
function limpar_link(string $u): string { $u = trim($u); return preg_match('~^https?://[^\s<>"]+$~i', $u) ? $u : ''; }

function inserir_item(PDO $bd, array $i): bool {
    $s = $bd->prepare('INSERT OR IGNORE INTO itens(' . implode(',', CAMPOS) . ',premios,origem,chave,criado) VALUES(' . str_repeat('?,', count(CAMPOS)) . '?,?,?,?)');
    $s->execute([...array_map(fn($c) => $i[$c] ?? (in_array($c, ['destaque','ano']) ? 0 : ''), CAMPOS),
        json_encode($i['premios'] ?? [], JSON_UNESCAPED_UNICODE), $i['origem'] ?? 'manual', chave_titulo($i['grupo'], $i['titulo']), date('c')]);
    return $s->rowCount() > 0;
}
function itens(string $onde = "status='publicado'"): array {
    return array_map(function ($i) { $i['premios'] = json_decode($i['premios'], true) ?: []; unset($i['chave']); return $i; },
        bd()->query("SELECT * FROM itens WHERE $onde ORDER BY ano DESC, destaque DESC, id")->fetchAll());
}

/* ---------- Busca automática de novidades ---------- */
function baixar(string $url): ?array {
    $teste = getenv('SITE_TESTE_API') ?: '';           // usado só nos testes
    if ($teste) $url = $teste . '?u=' . urlencode($url);
    $c = curl_init($url);
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 12, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3,
        CURLOPT_HTTPHEADER => ['Accept: application/json', 'User-Agent: portfolio-academico']]);
    $r = curl_exec($c); $ok = curl_getinfo($c, CURLINFO_HTTP_CODE) === 200;
    $j = $ok ? json_decode((string)$r, true) : null;
    return is_array($j) ? $j : null;
}
function existe(string $grupo, string $titulo): bool {
    $s = bd()->prepare('SELECT 1 FROM itens WHERE chave=?'); $s->execute([chave_titulo($grupo, $titulo)]); return (bool)$s->fetch();
}
function sincronizar(): array {
    $novos = []; $erros = [];
    $status = opcao('auto_publicar', '1') === '1' ? 'publicado' : 'rascunho';
    $orcid = config()['orcid'];
    $tipos = ['journal-article'=>'artigo','book-chapter'=>'capitulo','book'=>'capitulo','conference-paper'=>'anais','conference-abstract'=>'anais','conference-poster'=>'anais'];
    $w = baixar("https://pub.orcid.org/v3.0/$orcid/works");
    if ($w === null) $erros[] = 'ORCID não respondeu';
    $consultas = 0;
    foreach ($w['group'] ?? [] as $g) {
        $o = $g['work-summary'][0] ?? null; $titulo = trim($o['title']['title']['value'] ?? '');
        if ($titulo === '' || existe('publicacao', $titulo) || $consultas >= 15) continue;
        $consultas++;
        $doi = '';
        foreach ($o['external-ids']['external-id'] ?? [] as $x)
            if (($x['external-id-type'] ?? '') === 'doi') $doi = preg_replace('~^https?://(dx\.)?doi\.org/~i', '', $x['external-id-value']);
        $det = baixar("https://pub.orcid.org/v3.0/$orcid/work/" . (int)$o['put-code']);
        $autores = array_filter(array_map(fn($a) => trim($a['credit-name']['value'] ?? ''), $det['contributors']['contributor'] ?? []));
        $d = $o['publication-date'] ?? [];
        $ano = (int)($d['year']['value'] ?? date('Y'));
        $ok = inserir_item(bd(), ['grupo'=>'publicacao','tipo'=>$tipos[$o['type'] ?? ''] ?? 'apresentacao','titulo'=>$titulo,
            'autores'=>implode('; ', $autores) ?: 'Ferreira, Wellington Miarro','veiculo'=>$o['journal-title']['value'] ?? '','ano'=>$ano,
            'data'=>isset($d['month']['value']) ? sprintf('%d-%02d-%02d', $ano, $d['month']['value'], $d['day']['value'] ?? 1) : '',
            'doi'=>$doi,'url'=>limpar_link($o['url']['value'] ?? ''),'status'=>$status,'origem'=>'orcid']);
        if ($ok) $novos[] = $titulo;
    }
    // Repositórios do GitHub entram sempre como rascunho: nem todo repositório é portfólio.
    $gh = baixar('https://api.github.com/users/' . rawurlencode(config()['github']) . '/repos?per_page=100&sort=created');
    if ($gh === null) $erros[] = 'GitHub não respondeu';
    $conhecidos = array_map('strtolower', array_column(itens('1=1'), 'repo'));
    foreach ($gh ?? [] as $r) {
        // Só interessam os criados depois do site: os antigos já foram avaliados na montagem.
        if (!empty($r['fork']) || substr($r['created_at'] ?? '', 0, 10) < opcao('criado') || in_array(strtolower($r['html_url']), $conhecidos, true)) continue;
        $t = str_replace(['-', '_'], ' ', $r['name']);
        if (inserir_item(bd(), ['grupo'=>'site','tipo'=>'Site','titulo'=>$t,'resumo'=>$r['description'] ?? '','ano'=>(int)substr($r['created_at'], 0, 4),
            'data'=>substr($r['created_at'], 0, 10),'repo'=>limpar_link($r['html_url']),'url'=>limpar_link($r['homepage'] ?? ''),'status'=>'rascunho','origem'=>'github'])) $novos[] = "$t (rascunho)";
    }
    $r = ['quando' => date('c'), 'novos' => $novos, 'erros' => $erros];
    gravar_opcao('ultima_sinc', json_encode($r, JSON_UNESCAPED_UNICODE));
    return $r;
}

/** Lê o currículo exportado do Lattes (XML ou ZIP). */
function importar_lattes(string $arquivo): array {
    $xml = file_get_contents($arquivo);
    if (substr($xml, 0, 2) === 'PK') {
        if (!class_exists('ZipArchive')) falhar('Descompacte o arquivo do Lattes e envie o XML.');
        $z = new ZipArchive; $z->open($arquivo); $xml = $z->numFiles ? $z->getFromIndex(0, 30_000_000) : ''; $z->close();
    }
    libxml_use_internal_errors(true);
    $x = simplexml_load_string((string)$xml, null, LIBXML_NONET);
    if (!$x || $x->getName() !== 'CURRICULO-VITAE') falhar('Este arquivo não é um currículo Lattes em XML.');
    $id = preg_replace('/\D/', '', (string)$x['NUMERO-IDENTIFICADOR']);
    if ($id && !str_contains(json_decode(opcao('perfil'), true)['lattes'] ?? '', $id)) falhar('Este currículo Lattes é de outra pessoa.');
    $status = opcao('auto_publicar', '1') === '1' ? 'publicado' : 'rascunho';
    // nó => [tipo, dados básicos, título, ano, detalhamento, veículo]
    $mapa = [
        'ARTIGO-PUBLICADO' => ['artigo','DADOS-BASICOS-DO-ARTIGO','TITULO-DO-ARTIGO','ANO-DO-ARTIGO','DETALHAMENTO-DO-ARTIGO','TITULO-DO-PERIODICO-OU-REVISTA'],
        'ARTIGO-ACEITO-PARA-PUBLICACAO' => ['aceito','DADOS-BASICOS-DO-ARTIGO','TITULO-DO-ARTIGO','ANO-DO-ARTIGO','DETALHAMENTO-DO-ARTIGO','TITULO-DO-PERIODICO-OU-REVISTA'],
        'CAPITULO-DE-LIVRO-PUBLICADO' => ['capitulo','DADOS-BASICOS-DO-CAPITULO','TITULO-DO-CAPITULO-DO-LIVRO','ANO','DETALHAMENTO-DO-CAPITULO','TITULO-DO-LIVRO'],
        'TRABALHO-EM-EVENTOS' => ['anais','DADOS-BASICOS-DO-TRABALHO','TITULO-DO-TRABALHO','ANO-DO-TRABALHO','DETALHAMENTO-DO-TRABALHO','TITULO-DOS-ANAIS-OU-PROCEEDINGS'],
        'APRESENTACAO-DE-TRABALHO' => ['apresentacao','DADOS-BASICOS-DA-APRESENTACAO-DE-TRABALHO','TITULO','ANO','DETALHAMENTO-DA-APRESENTACAO-DE-TRABALHO','NOME-DO-EVENTO'],
    ];
    $novos = [];
    foreach ($mapa as $no => [$tipo, $basico, $t, $a, $det, $veic]) foreach ($x->xpath("//$no") as $n) {
        $b = $n->{$basico}; $titulo = trim((string)$b[$t]); if ($titulo === '') continue;
        $autores = [];
        foreach ($n->AUTORES as $au) $autores[(int)$au['ORDEM-DE-AUTORIA']] = trim(explode(';', (string)$au['NOME-PARA-CITACAO'])[0]);
        ksort($autores);
        $pi = (string)$n->{$det}['PAGINA-INICIAL']; $pf = (string)$n->{$det}['PAGINA-FINAL']; $v = (string)$n->{$det}['VOLUME'];
        if (inserir_item(bd(), ['grupo'=>'publicacao','tipo'=>$tipo,'titulo'=>$titulo,'autores'=>implode('; ', $autores),'veiculo'=>(string)$n->{$det}[$veic],
            'detalhe'=>implode(', ', array_filter([$v ? "v. $v" : '', $pi ? "p. $pi" . ($pf ? "-$pf" : '') : ''])),'ano'=>(int)$b[$a],
            'doi'=>(string)$b['DOI'],'status'=>$status,'origem'=>'lattes'])) $novos[] = $titulo;
    }
    return ['novos' => $novos, 'erros' => []];
}
