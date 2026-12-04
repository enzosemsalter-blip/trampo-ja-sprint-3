# Trampo Já

Plataforma demonstrativa de vagas por diária em São Paulo e Guarulhos. Freelancers encontram vagas e acompanham candidaturas. Empresas publicam anúncios e consultam os candidatos. O painel administrativo acompanha as movimentações da plataforma.

[Site publicado](https://trampo-ja-alpha.vercel.app) · [Painel administrativo](https://trampo-ja-alpha.vercel.app/#painel)

## Executar localmente

Use Node.js 22.12+ e Python 3.11+. Na raiz do projeto:

```sh
npm ci
npm run build
python3 app.py
```

Abra http://127.0.0.1:8000. Para editar a interface com recarga automática, mantenha a API na porta 8000 e rode `npm run dev` em outro terminal. O banco SQLite local fica em `trampo-ja.sqlite3`. Para usar outro arquivo, defina `TRAMPOJA_DB`.

## Interface

A interface usa React, Material UI, o SpotlightCard do React Bits, ícones Lucide e a fonte Manrope. Os filtros incluem cidade, bairro, categoria, diária mínima e distância aproximada. A localização do dispositivo e as vagas salvas ficam no navegador. Os anúncios iniciais identificados como exemplos e os pagamentos simulados fazem parte da demonstração. Use dados fictícios.

- [Material UI](https://mui.com/material-ui/)
- [SpotlightCard e licença](src/components/REACT-BITS-LICENSE.md) · [React Bits](https://reactbits.dev/components/spotlight-card)
- [Fotografia de São Paulo via Unsplash](https://images.unsplash.com/photo-1543059080-f9b1272213d5)

## Dados e painel na Vercel

O GitHub dispara o deploy de `main`. A Vercel compila a interface com Vite e encaminha `/api/*` à aplicação Python. A API mantém o banco SQLite em um Blob **privado** conectado ao projeto, usando `BLOB_READ_WRITE_TOKEN` somente no servidor. Cada consulta lê a versão atual na origem. As gravações usam o ETag da versão lida e repetem a transação em caso de conflito confirmado. Produção e preview usam arquivos distintos. O custo de cada operação cresce com o tamanho do banco. Esse modelo atende uma demonstração pequena.

Acesse **Administração** no rodapé, selecione **Administrador** e use `painel@example.test`. A senha de produção está na variável `TRAMPOJA_ADMIN_PASSWORD` do projeto. Para alterá-la, edite a configuração na Vercel e faça um novo deploy. As senhas públicas da tabela abaixo funcionam apenas no ambiente local.

| Perfil local | E-mail | Senha |
| --- | --- | --- |
| Administrador | painel@example.test | PainelDemo2026! |
| Empresa | empresa@example.test | EmpresaDemo2026! |
| Freelancer | freelancer@example.test | FreelaDemo2026! |

O painel consulta os últimos 100 eventos a cada cinco segundos e permite navegar pelo histórico anterior. Registra cadastros, entradas e saídas, publicações, candidaturas, edições, alterações de status e de pagamentos simulados na mesma transação da operação. As abas Vagas e Contas permitem gerenciar os registros e exportar CSV. A área da empresa restringe as candidaturas aos anúncios daquela conta.
