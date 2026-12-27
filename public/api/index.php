<?php
declare(strict_types=1);
ini_set('display_errors', '0');
date_default_timezone_set('America/Campo_Grande');
require __DIR__ . '/nucleo.php';
set_exception_handler(function ($e) { error_log((string)$e); falhar('Algo deu errado no servidor. Tente de novo em instantes.', 500); });

$r = $_GET['r'] ?? '';
$post = $_SERVER['REQUEST_METHOD'] === 'POST';
$in = json_decode(file_get_contents('php://input') ?: '', true) ?: [];
$ip = substr(hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . config()['chave']), 0, 20);
$texto = fn(string $c, int $max) => mb_substr(trim(is_scalar($in[$c] ?? '') ? (string)($in[$c] ?? '') : ''), 0, $max);
$foto = fn(string $c) => preg_match('~^uploads/[a-z0-9]+\.(jpg|png|webp)$~', $texto($c, 200)) ? $texto($c, 200) : '';
$publicos = 'id,post_id,nome,vinculo,mensagem,destaque,criado';

/* ---------- Área pública ---------- */
if ($r === 'tudo') {
    responder(['perfil' => json_decode(opcao('perfil'), true), 'itens' => itens(),
        'posts' => bd()->query("SELECT * FROM posts WHERE status='publicado' ORDER BY data DESC, id DESC")->fetchAll(),
        'comentarios' => bd()->query("SELECT $publicos FROM comentarios WHERE status='aprovado' ORDER BY destaque DESC, id DESC LIMIT 300")->fetchAll(),
        'buscar_novidades' => time() - (int)opcao('pulso', '0') > 86400]);
}
if ($r === 'pulso' && $post) {          // chamado pelo navegador dos visitantes; só age uma vez por dia
    bd()->exec("INSERT OR IGNORE INTO opcoes VALUES('pulso','0')");
    $t = bd()->prepare("UPDATE opcoes SET valor=? WHERE nome='pulso' AND CAST(valor AS INTEGER) < CAST(? AS INTEGER)");
    $t->execute([(string)time(), time() - 86400]);
    if (!$t->rowCount()) responder(['novos' => 0]);
    set_time_limit(120); responder(['novos' => count(sincronizar()['novos'])]);
}
if ($r === 'comentar' && $post) {
    if ($texto('site', 50) !== '') responder(['ok' => true]);      // campo-isca: só robôs preenchem
    $nome = $texto('nome', 80); $msg = $texto('mensagem', 1200);
    if (mb_strlen($nome) < 2 || mb_strlen($msg) < 5) falhar('Preencha seu nome e escreva a mensagem.');
    if (empty($in['autorizo'])) falhar('Marque a autorização para publicar seu nome e sua mensagem.');
    $q = bd()->prepare('SELECT COUNT(*) FROM comentarios WHERE ip=? AND criado>?'); $q->bindValue(1, $ip); $q->bindValue(2, time() - 3600, PDO::PARAM_INT); $q->execute();
    if ($q->fetchColumn() >= 5) falhar('Você já enviou várias mensagens. Tente de novo mais tarde.', 429);
    $pid = (int)($in['post_id'] ?? 0) ?: null;
    if ($pid) { $q = bd()->prepare("SELECT 1 FROM posts WHERE id=? AND status='publicado'"); $q->execute([$pid]); if (!$q->fetch()) falhar('Publicação não encontrada.', 404); }
    bd()->prepare('INSERT INTO comentarios(post_id,nome,vinculo,mensagem,ip,criado) VALUES(?,?,?,?,?,?)')->execute([$pid, $nome, $texto('vinculo', 80), $msg, $ip, time()]);
    responder(['ok' => true]);
}
if ($r === 'importar' && $post) {       // robô em Python
    if (config()['chave'] === 'TROCAR-CHAVE' || !hash_equals(config()['chave'], (string)($_SERVER['HTTP_X_CHAVE'] ?? ''))) falhar('Chave inválida.', 403);
    $novos = [];
    foreach (array_slice((array)($in['itens'] ?? []), 0, 400) as $i) {
        if (!is_array($i) || empty($i['titulo']) || !is_string($i['titulo'])) continue;
        $l = ['grupo'=>'publicacao','status'=>'rascunho','origem'=>'robo','ano'=>(int)($i['ano'] ?? 0)];
        foreach (['tipo','titulo','autores','veiculo','detalhe','data','doi'] as $c) $l[$c] = is_scalar($i[$c] ?? '') ? mb_substr(trim((string)($i[$c] ?? '')), 0, 600) : '';
        if (inserir_item(bd(), $l)) $novos[] = $l['titulo'];
    }
    responder(['novos' => $novos]);
}

/* ---------- Painel ---------- */
session_name('painel');
session_set_cookie_params(['httponly' => true, 'samesite' => 'Strict', 'path' => '/',
    'secure' => (($_SERVER['HTTPS'] ?? 'off') !== 'off' && !empty($_SERVER['HTTPS'])) || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https']);
session_start();
$sem_senha = opcao('senha') === '' || config()['redefinir_senha'] === true;
$sessao = fn() => ['logado' => !empty($_SESSION['ok']), 'token' => $_SESSION['token'] ?? '', 'criar_senha' => $sem_senha];

if ($r === 'sessao') responder($sessao());
if (($r === 'entrar' || $r === 'criar-senha') && $post) {
    $q = bd()->prepare('DELETE FROM tentativas WHERE quando<?'); $q->bindValue(1, time() - 900, PDO::PARAM_INT); $q->execute();
    $q = bd()->prepare('SELECT COUNT(*) FROM tentativas WHERE ip=?'); $q->execute([$ip]);
    if ($q->fetchColumn() >= 6) falhar('Muitas tentativas. Aguarde 15 minutos.', 429);
    $senha = is_string($in['senha'] ?? null) ? $in['senha'] : '';
    $errou = function (string $m) use ($ip) { bd()->prepare('INSERT INTO tentativas VALUES(?,?)')->execute([$ip, time()]); falhar($m, 401); };
    if ($r === 'criar-senha') {
        if (!$sem_senha) falhar('A senha já foi criada.', 403);
        if (config()['chave'] === 'TROCAR-CHAVE') falhar('Troque a chave no arquivo config.php antes de criar a senha.', 403);
        if (!hash_equals(config()['chave'], $texto('chave', 100))) $errou('A chave não confere com a do arquivo config.php.');
        if (mb_strlen($senha) < 8) falhar('Use uma senha com pelo menos 8 caracteres.');
        gravar_opcao('senha', password_hash($senha, PASSWORD_DEFAULT));
        $sem_senha = false;
    } elseif (!password_verify($senha, opcao('senha'))) $errou('Senha incorreta.');
    session_regenerate_id(true);
    $_SESSION = ['ok' => true, 'token' => bin2hex(random_bytes(24))];
    responder(['logado' => true, 'token' => $_SESSION['token'], 'criar_senha' => false]);
}
if (empty($_SESSION['ok'])) falhar('Entre no painel para continuar.', 401);
if ($r === 'sair' && $post) { $_SESSION = []; session_destroy(); responder(['ok' => true]); }
if ($r === 'painel') responder(['itens' => itens('1=1'), 'posts' => bd()->query('SELECT * FROM posts ORDER BY data DESC, id DESC')->fetchAll(),
    'comentarios' => bd()->query("SELECT $publicos,status FROM comentarios ORDER BY id DESC")->fetchAll(), 'perfil' => json_decode(opcao('perfil'), true),
    'ultima_sinc' => json_decode(opcao('ultima_sinc'), true), 'auto_publicar' => opcao('auto_publicar', '1') === '1']);

if (!$post || !hash_equals($_SESSION['token'], (string)($_SERVER['HTTP_X_TOKEN'] ?? ''))) falhar('Sessão expirada. Entre de novo.', 401);
$id = (int)($in['id'] ?? 0);
switch ($r) {
    case 'comentario':
        $s = $in['status'] ?? '';
        if ($s === 'excluir') bd()->prepare('DELETE FROM comentarios WHERE id=?')->execute([$id]);
        elseif (in_array($s, ['pendente', 'aprovado'], true)) bd()->prepare('UPDATE comentarios SET status=?, destaque=? WHERE id=?')->execute([$s, empty($in['destaque']) ? 0 : 1, $id]);
        else falhar('Ação desconhecida.');
        responder(['ok' => true]);
    case 'item':
        if (!in_array($in['grupo'] ?? '', ['publicacao', 'projeto', 'site'], true) || $texto('titulo', 400) === '') falhar('Informe o título.');
        $st = in_array($in['status'] ?? '', ['publicado', 'rascunho', 'oculto'], true) ? $in['status'] : 'rascunho';
        $l = ['grupo'=>$in['grupo'],'tipo'=>$texto('tipo', 40),'titulo'=>$texto('titulo', 400),'autores'=>$texto('autores', 600),'veiculo'=>$texto('veiculo', 300),'detalhe'=>$texto('detalhe', 200),
            'ano'=>(int)($in['ano'] ?? date('Y')),'data'=>$texto('data', 10),'doi'=>preg_replace('~^https?://(dx\.)?doi\.org/~i', '', $texto('doi', 200)),'url'=>limpar_link($texto('url', 500)),
            'repo'=>limpar_link($texto('repo', 500)),'resumo'=>$texto('resumo', 1500),'destaque'=>empty($in['destaque']) ? 0 : 1,'status'=>$st];
        $pr = array_values(array_filter(array_map(fn($x) => is_scalar($x) ? mb_substr(trim((string)$x), 0, 200) : '', (array)($in['premios'] ?? []))));
        if (!$id) { if (!inserir_item(bd(), $l + ['premios' => $pr])) falhar('Já existe um item com esse título. Procure por ele na lista.'); }
        else bd()->prepare('UPDATE itens SET ' . implode('=?,', CAMPOS) . '=?, premios=? WHERE id=?')
            ->execute([...array_map(fn($c) => $l[$c], CAMPOS), json_encode($pr, JSON_UNESCAPED_UNICODE), $id]);
        responder(['ok' => true]);
    case 'post':
        if ($texto('titulo', 200) === '' || $texto('conteudo', 60000) === '') falhar('Escreva o título e o texto.');
        $data = preg_match('/^\d{4}-\d\d-\d\d$/', $texto('data', 10)) ? $texto('data', 10) : date('Y-m-d');
        $v = [$texto('titulo', 200), $texto('resumo', 300), $texto('conteudo', 60000), $foto('capa'), $data, ($in['status'] ?? '') === 'publicado' ? 'publicado' : 'rascunho'];
        if ($id) bd()->prepare('UPDATE posts SET titulo=?,resumo=?,conteudo=?,capa=?,data=?,status=? WHERE id=?')->execute([...$v, $id]);
        else {
            $base = trim(substr(trim(preg_replace('/[^a-z0-9]+/', '-', sem_acento($v[0])), '-'), 0, 60), '-') ?: 'texto';
            $slug = $base; $q = bd()->prepare('SELECT 1 FROM posts WHERE slug=?');
            for ($n = 2; $q->execute([$slug]) && $q->fetch(); $n++) $slug = "$base-$n";
            $q->closeCursor();
            bd()->prepare('INSERT INTO posts(titulo,resumo,conteudo,capa,data,status,slug) VALUES(?,?,?,?,?,?,?)')->execute([...$v, $slug]);
        }
        responder(['ok' => true]);
    case 'post-excluir':
        bd()->prepare('DELETE FROM comentarios WHERE post_id=?')->execute([$id]);
        bd()->prepare('DELETE FROM posts WHERE id=?')->execute([$id]); responder(['ok' => true]);
    case 'perfil':
        $p = json_decode(opcao('perfil'), true);
        foreach (['lattes','scholar','orcid','linkedin','github','instagram'] as $c) $p[$c] = limpar_link($texto($c, 300));
        $p['frase'] = $texto('frase', 300); $p['email'] = filter_var($texto('email', 120), FILTER_VALIDATE_EMAIL) ?: '';
        $p['foto'] = $foto('foto');
        gravar_opcao('perfil', json_encode($p, JSON_UNESCAPED_UNICODE)); responder(['ok' => true]);
    case 'auto': gravar_opcao('auto_publicar', empty($in['ligado']) ? '0' : '1'); responder(['ok' => true]);
    case 'sincronizar': set_time_limit(180); responder(sincronizar());
    case 'lattes': case 'imagem':
        $f = $_FILES['arquivo'] ?? null;
        if (!$f || $f['error'] !== UPLOAD_ERR_OK) falhar('O arquivo não chegou. Ele pode ser maior do que a hospedagem aceita.');
        if ($r === 'lattes') responder(importar_lattes($f['tmp_name']));
        $ext = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp'][@getimagesize($f['tmp_name'])[2] ?? 0] ?? null;
        if (!$ext) falhar('Envie uma imagem JPG, PNG ou WebP.');
        if ($f['size'] > 6_000_000) falhar('A imagem passa de 6 MB. Envie uma menor.');
        $nome = 'uploads/' . bin2hex(random_bytes(10)) . ".$ext";
        if (!move_uploaded_file($f['tmp_name'], RAIZ . "/$nome")) falhar('A pasta "uploads" precisa de permissão de escrita.', 500);
        responder(['caminho' => $nome]);
}
falhar('Endereço não encontrado.', 404);
