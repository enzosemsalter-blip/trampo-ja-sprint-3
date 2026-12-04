# Trampo Já

O Trampo Já conecta freelancers e empresas em São Paulo capital e Guarulhos. O site tem quatro telas públicas: Buscar vagas, Como funciona, Anunciar e Cadastro.

## Abrir o projeto

Na pasta do repositório, execute `python3 app.py` em Linux ou macOS, ou `py app.py` no Windows. Abra [http://127.0.0.1:8000](http://127.0.0.1:8000). Use Python 3.10 ou superior. O projeto usa a biblioteca padrão e cria o banco SQLite `trampo-ja.sqlite3` na primeira execução. Para encerrar, pressione `Ctrl+C`.

Para testar com outro banco, configure a variável de ambiente `TRAMPOJA_DB` com o caminho de um arquivo SQLite antes de iniciar o servidor. O SQLite mantém os cadastros, os anúncios e as candidaturas entre execuções.

## Deploy na Vercel

Conecte este repositório ao projeto da Vercel e mantenha **Root Directory** na raiz do repositório. O arquivo `vercel.json` encaminha a página inicial, os arquivos estáticos e a API para o ponto de entrada Python `wsgi.py`.

O deploy serve como demonstração. O SQLite fica em `/tmp` na Vercel. Cadastros, vagas, candidaturas e sessões podem desaparecer entre instâncias ou após um novo deploy. Use apenas dados fictícios. Para armazenar dados reais, é necessário um banco persistente e contas administrativas com credenciais próprias.

## Demonstrar o projeto

| Perfil | E-mail de teste | Senha de teste |
| --- | --- | --- |
| Administrador | `painel@example.test` | `PainelDemo2026!` |
| Empresa | `empresa@example.test` | `EmpresaDemo2026!` |
| Freelancer | `freelancer@example.test` | `FreelaDemo2026!` |

Para usar o login administrativo de teste, escolha **Entrar → Administrador**. Use **Painel administrativo → Contas → Criar conta** para cadastrar outro administrador.

1. Como visitante, explore a busca e a prévia de Anunciar. Em **Como funciona**, execute a simulação do pagamento retido até a confirmação das duas partes. Essa simulação é independente das candidaturas salvas e usa valores fictícios.
2. Entre como **Empresa** e use **Anunciar** para publicar uma vaga em São Paulo ou Guarulhos. Preencha cidade, bairro, rua ou avenida e número. CEP e complemento são opcionais. Acesse **Meus anúncios e candidaturas** pelo menu superior da empresa.
3. Saia e entre como **Freelancer**. Encontre a vaga combinando categoria, cidade e bairro. Envie a candidatura e acompanhe o registro em **Minhas candidaturas**.
4. Volte à conta da **Empresa**, abra **Meus anúncios** e selecione **Ver** para consultar os dados fictícios da candidatura.
5. Entre como **Administrador** e abra **Painel administrativo → Vagas**. Na coluna **Status**, escolha **Ativa** ou **Arquivada** e clique em **Salvar status**. Em **Contas**, crie perfis de empresa, freelancer e administrador ou controle a situação das contas de empresas e freelancers. Abra as candidaturas de uma vaga para registrar a retenção e a liberação simuladas. O estado fica salvo no SQLite e pode ser consultado pelos envolvidos.

Os quadros de **Como funciona** abrem o formulário de cadastro no perfil escolhido. Novos cadastros solicitam CPF para freelancers e CNPJ para empresas. A validação confere o formato e os dígitos verificadores. Use documentos de teste.

Em **Buscar vagas**, abra **Filtrar por distância aproximada** e clique em **Usar minha localização**. O navegador solicita permissão e ordena os resultados pela proximidade. Para limitar a busca, escolha uma distância máxima. O recurso funciona em HTTPS ou no endereço local do projeto. Também é possível escolher um bairro de referência manualmente.

O cálculo ocorre no navegador e usa pontos aproximados dos bairros. Em vagas com endereço completo, **Ver no mapa** abre a busca pelo endereço. Vagas sem coordenadas seguem disponíveis nos outros filtros. As vagas iniciais são exemplos para testar o fluxo. Use dados fictícios no projeto local.
