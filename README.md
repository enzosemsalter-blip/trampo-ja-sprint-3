# Trampo Já

Protótipo acadêmico para publicação de vagas freelancer e registro de candidaturas. A tela Anunciar está integrada ao início, ao guia Como funciona, à busca, ao cadastro e ao painel.

## Abrir o projeto

1. Extraia o ZIP e abra o terminal do VS Code na pasta `trampo-ja-integrado`.
2. Execute `python app.py`. No Windows, também é possível usar `py app.py`. No macOS ou Linux, use `python3 app.py`.
3. Abra [http://127.0.0.1:8000](http://127.0.0.1:8000).

Use Python 3.10 ou superior. O projeto usa a biblioteca padrão do Python e cria o banco `trampo-ja.sqlite3` na primeira execução. Para encerrar o servidor, pressione `Ctrl+C`.

## Demonstrar a integração

1. Em **Anunciar**, use o perfil de teste de **Contratante** e publique uma vaga. Um local como `Centro, Guarulhos – SP` permite demonstrar o filtro por distância.
2. Em **Buscar vagas**, localize a vaga. Troque o perfil para **Freelancer** e clique em **Candidatar-se**.
3. Abra o **Painel** com o perfil administrativo de teste. A aba **Vagas** exibe o anúncio e a contagem de candidaturas. A aba **Usuários** mostra os cadastros.
4. Em **Cadastro**, crie um perfil fictício para demonstrar o registro e a tela **Entrar**. Use, por exemplo, um endereço de e-mail terminado em `@example.test`.

## Estrutura

- `static/index.html`, `static/styles.css` e `static/app.js` contêm a interface.
- `app.py` serve as telas e a API local.
- `schema.sql` define `usuarios`, `vagas`, `candidaturas_escrow` e `sessoes`. A diária é armazenada em centavos.

Rode localmente, com dados fictícios. Os perfis de demonstração entram sem senha pelo seletor. A busca calcula distâncias aproximadas em linha reta para os bairros de referência disponíveis. As candidaturas ficam salvas no banco. O protótipo não movimenta dinheiro.
