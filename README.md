![Estante — Buscador de Livros](.github/banner.png)

# Estante — Buscador de Livros

[![Testes](https://github.com/CodeWhispering/book-search/actions/workflows/testes.yml/badge.svg)](https://github.com/CodeWhispering/book-search/actions/workflows/testes.yml)

Buscador de livros em **Vue 3** com a API aberta do **Open Library**: busca por título, autor ou assunto, filtros de idioma e ordenação, paginação, **detalhes da obra com descrição, assuntos e edições**, capas, e uma **estante pessoal** (quero ler, lendo, lido) com nota e backup. Sem chave de API e sem backend.

![Estante — resultados](screenshots/desktop.png)

## O problema

Quem lê muito acaba com listas espalhadas: anotações no celular, prints de capas, abas abertas. E as livrarias mostram só o que está à venda. O Estante usa o catálogo aberto do Open Library (milhões de obras, de domínio público e atuais) para encontrar um livro, entender do que ele trata, ver quais edições existem e guardar tudo numa estante organizada por status de leitura.

## Funcionalidades

- **Busca** em tudo, só no título, só no autor ou só no assunto, com validação
- **Filtros**: idioma (português, inglês, espanhol…) e ordenação (relevância, mais recentes, mais antigos, mais edições)
- **Paginação** de 20 em 20, com o total de resultados
- **Resultado** com capa, subtítulo, autores, ano da primeira publicação, número de edições, idiomas (português primeiro), páginas, assuntos e selo de **leitura gratuita** ou **empréstimo digital**
- **Página da obra**: capa grande, autores com datas de vida (clique para buscar outras obras do autor), descrição limpa (sem links em Markdown nem blocos de referência), assuntos clicáveis, lugares e época, **tabela de edições** (editora, ano, idioma, páginas, ISBN) e links externos validados
- Obras mescladas no Open Library (redirecionamentos) são seguidas automaticamente
- **Minha estante**: quero ler, lendo, lido; nota de 1 a 5 estrelas; abas com contagem; **exportar e importar** backup em JSON (com validação); sincroniza entre abas
- Livros **sem capa** ganham uma capa tipográfica, em vez de imagem quebrada
- Rotas compartilháveis: `#/busca?q=machado&campo=author&idioma=por`, `#/livro/OL…W`, `#/estante?status=read`
- Estados de carregando, vazio e erro com "Tentar novamente"; consultas antigas são canceladas
- Responsivo: no celular, a tabela de edições vira cartões

## Boas práticas com a API

O Open Library é mantido pelo Internet Archive, sem fins lucrativos, e pede uso responsável. Este app:

- faz **no máximo uma requisição por segundo** (fila com intervalo mínimo em `createThrottle`);
- pede **só os campos usados** (`fields=key,title,author_name,…`) em vez da resposta completa;
- **guarda em cache** as respostas por 1 hora, sem repetir buscas e obras já abertas;
- não busca a cada tecla: a busca roda ao enviar o formulário ou mudar um filtro.

O Open Library também recomenda identificar a aplicação pelo cabeçalho `User-Agent`, mas os navegadores **não permitem** definir esse cabeçalho via `fetch`. Para uso intenso, o caminho é colocar um pequeno proxy no servidor que envie o `User-Agent` com um contato (como no projeto [movie-search](https://github.com/CodeWhispering/movie-search)).

## Tecnologias

- **Vue 3** (Composition API, `<script setup>`) + **Vite**
- **Vitest** + jsdom (componentes montados com `createApp`, sem bibliotecas extras)
- Fontes Literata e Work Sans via `@fontsource`

## Endpoints usados

| Uso | Endpoint |
|---|---|
| Busca | `GET https://openlibrary.org/search.json?q=…&fields=…&limit=20&page=…` (`title`, `author` ou `subject` nas buscas por campo) |
| Obra | `GET https://openlibrary.org/works/{OLID}.json` |
| Autor | `GET https://openlibrary.org/authors/{OLID}.json` |
| Edições | `GET https://openlibrary.org/works/{OLID}/editions.json?limit=8` |
| Capas | `https://covers.openlibrary.org/b/id/{cover_i}-M.jpg` (tamanhos S, M e L) |

## Estrutura

```
book-search/
├── index.html
├── src/
│   ├── App.vue               # Cabeçalho, rotas e telas
│   ├── store.js              # Cliente da API + estante reativa e persistida
│   ├── components/           # Busca, resultados, obra, estante, capa, estrelas
│   └── lib/
│       ├── openlibrary.js    # Cliente: fila de 1 req/s, cache, erros tipados e normalização
│       ├── shelf.js          # Regras da estante, backup e validação
│       ├── route.js          # Rotas por hash
│       └── labels.js         # Idiomas, rótulos e plurais em português
├── tests/                    # Vitest + Open Library simulado com fixtures
└── screenshots/
```

## Instalação e execução

> **No Windows:** dois cliques em `iniciar.bat` instalam as dependências (só na primeira vez) e abrem o projeto.

Requisitos: **Node.js 20+** e npm. Não há variáveis de ambiente.

```bash
git clone https://github.com/CodeWhispering/book-search.git
cd book-search
npm install
npm run dev       # http://localhost:5173
npm run build     # gera dist/ (caminhos relativos: funciona em qualquer subpasta)
npm run preview
```

## Testes

```bash
npm test
```

26 testes, sem internet (um Open Library falso em `tests/fake-openlibrary.js` responde com as fixtures):

- parâmetros de busca (campos, filtro de idioma na consulta, validação), normalização dos resultados, limpeza da descrição, edições, capas e rótulos;
- cliente: paginação, cache, obra com autores e edições, redirecionamento de obras mescladas, falha parcial (autor/edições), erros 404/429/5xx, rede, JSON inválido, timeout e o intervalo de 1 s entre requisições;
- estante: status, notas, contagens, ordenação, dados adulterados, exportação e importação;
- a interface montada em jsdom: validação, busca, paginação e filtros, sem resultados, guardar na estante, página da obra com nota, obra inexistente, falha de rede com nova tentativa e a estante com abas, importação e remoção.

## Exemplos de uso

| Ação | Resultado |
|---|---|
| Autor: `Machado de Assis` | Obras do autor, com edições e idiomas |
| Assunto: `science fiction` + idioma Português | Ficção científica com edições em português |
| Abrir uma obra → "+ Quero ler" → ★★★★ | Livro na estante com nota 4 |
| Estante → Exportar | Arquivo `estante-AAAA-MM-DD.json` para backup |

## Capturas de tela

| Obra | Minha estante | Início |
|---|---|---|
| ![Obra](screenshots/detail.png) | ![Estante](screenshots/shelf.png) | ![Início](screenshots/home.png) |

| Mobile | Obra no mobile |
|---|---|
| ![Mobile](screenshots/mobile.png) | ![Obra mobile](screenshots/mobile-detail.png) |

> As capturas foram geradas por um teste automatizado num ambiente **sem acesso à internet**, com respostas simuladas no formato do Open Library. As **capas são ilustrações geradas pelo teste**, e identificadores, editoras e ISBNs das edições são ilustrativos. Com `npm run dev`, o app usa o catálogo e as capas reais.

## Licença

MIT. Dados bibliográficos do Open Library (CC0); capas sujeitas aos direitos dos respectivos detentores.
