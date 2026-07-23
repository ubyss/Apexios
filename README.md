# Appxios

Cliente desktop local para criar, organizar e testar APIs. O Appxios combina uma interface limpa com coleções, ambientes, histórico e visualização avançada de respostas — sem exigir conta e mantendo os dados no dispositivo.

Construído com React, TypeScript e Tauri 2.

## Visão geral

![Resposta Raw expandida no Appxios](docs/screenshots/response-raw-expanded.png)

## Principais recursos

- Requisições `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD` e `OPTIONS`.
- Query parameters, headers, body, timeout e redirecionamentos.
- Autenticação No Auth, Bearer Token, Basic Auth e API Key.
- Coleções, pastas recursivas, duplicação, exclusão e drag and drop.
- Variáveis e autenticação herdáveis por coleção.
- Ambientes com interpolação de `{{variáveis}}`.
- Respostas em Preview, JSON, Raw, Headers e Cookies.
- Coloração de sintaxe, busca com marcação, zoom, cópia e download da resposta.
- Visualização de resposta expandida em tela cheia.
- Histórico local, abas abertas e salvamento automático.
- Importação de Postman v2.1, cURL, OpenAPI e arquivos do Appxios.
- Exportação de coleções no formato Appxios.
- Temas claro e escuro e personalização da tipografia.

## Visualização de JSON

![Resposta JSON formatada no Appxios](docs/screenshots/response-json.png)

## Instalação para desenvolvimento

### Requisitos

- [Node.js](https://nodejs.org/) 20 ou superior.
- [Rust](https://www.rust-lang.org/tools/install) com o toolchain estável.
- Dependências do [Tauri 2](https://v2.tauri.app/start/prerequisites/) para o seu sistema operacional.
- No Windows, Microsoft Edge WebView2 e ferramentas de compilação C++ do Visual Studio.

### Executar o aplicativo

```bash
git clone https://github.com/ubyss/Appxios.git
cd Appxios
npm install
npm run dev:tauri
```

Para executar apenas a interface no navegador:

```bash
npm run dev
```

Algumas funções nativas, como requisições pelo plugin HTTP e controles da janela, dependem do ambiente Tauri.

## Gerar um instalador

```bash
npm install
npm run tauri build
```

Os artefatos serão gerados dentro de `src-tauri/target/release/bundle`.

## Scripts disponíveis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia a interface com Vite. |
| `npm run dev:tauri` | Inicia o aplicativo desktop em desenvolvimento. |
| `npm run build` | Verifica o TypeScript e gera a interface de produção. |
| `npm run tauri build` | Gera o aplicativo e os instaladores desktop. |
| `npm run preview` | Visualiza localmente a interface compilada. |

## Estrutura do projeto

```text
src/
├── components/      # Telas e componentes da interface
├── lib/             # HTTP, importação, variáveis e utilitários
├── store/           # Estado global e persistência local
├── App.tsx          # Navegação e composição principal
└── types.ts         # Tipos do domínio

src-tauri/
├── capabilities/    # Permissões do aplicativo desktop
├── icons/           # Ícones dos instaladores
├── src/             # Inicialização nativa em Rust
└── tauri.conf.json  # Configuração da janela e do bundle
```

## Dados e segurança

Os workspaces, coleções, ambientes, histórico e preferências são armazenados localmente no WebView do Tauri.

- Revise coleções antes de exportá-las ou compartilhá-las.
- Não publique tokens, senhas, cookies ou chaves de API.
- Evite versionar arquivos `.env`; eles já estão ignorados pelo Git.
- Dados apagados ou redefinidos pelo aplicativo podem não ser recuperáveis.

## Importação

O Appxios aceita arquivos compatíveis pela tela **Importar**. Após a importação, revise URLs, variáveis e credenciais antes de executar as requisições.

## Tecnologias

- React 18
- TypeScript
- Vite
- Tauri 2
- Rust
- Lucide Icons

## Contribuição

1. Crie um fork do projeto.
2. Abra uma branch para sua alteração.
3. Faça commits objetivos.
4. Abra um Pull Request explicando o problema e a solução.

Ao alterar a interface, inclua capturas de tela quando isso ajudar na revisão.
