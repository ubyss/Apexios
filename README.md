<p align="center">
  <img src="docs/apexios-icon.png" alt="Ícone do Apexios" width="128" height="128" />
</p>

<h1 align="center">Apexios</h1>

<p align="center">
  <strong>Cliente desktop local para criar, organizar e testar APIs</strong><br />
  Sem conta. Sem nuvem obrigatória. Dados no seu dispositivo.
</p>

<p align="center">
  <a href="https://github.com/ubyss/Apexios/releases/latest">Download</a> ·
  <a href="#privacidade">Privacidade</a> ·
  <a href="#segurança">Segurança</a> ·
  <a href="#uso-comercial">Uso comercial</a> ·
  <a href="#licença">Licença MIT</a>
</p>

---

O **Apexios** é um aplicativo desktop para desenvolvimento e testes de HTTP. Você monta requisições, organiza coleções, gerencia ambientes, inspeciona respostas e sobe mocks locais — tudo processado no seu computador, com React, TypeScript e Tauri 2.

## Visão geral

![Tela inicial do Apexios](docs/screenshots/home.png)

## Download

Baixe a versão mais recente na página oficial de [Releases do GitHub](https://github.com/ubyss/Apexios/releases/latest).

| Sistema | Instalador |
| --- | --- |
| Windows 10/11 | `.msi` (recomendado) ou `.exe` |
| macOS | `.dmg` para Apple Silicon ou Intel |
| Linux | `.AppImage`, `.deb` ou `.rpm` |

Os instaladores são publicados automaticamente quando uma nova versão é marcada com uma tag no formato `v1.0.0`. Se a página ainda estiver vazia, a primeira release ainda não foi publicada.

Importante: **Code > Download ZIP** baixa apenas o código-fonte. Para instalar o Apexios, use os arquivos `.exe`, `.msi`, `.dmg`, `.AppImage`, `.deb` ou `.rpm` disponíveis na página de [Releases](https://github.com/ubyss/Apexios/releases/latest).

## O que a aplicação faz

| Área | Detalhe |
| --- | --- |
| **Requisições** | `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS` com query, headers, body, timeout e redirecionamentos |
| **Autenticação** | Sem auth, Bearer Token, Basic Auth e API Key |
| **Organização** | Workspaces, coleções, pastas recursivas, ícones personalizados, drag and drop e abas |
| **Ambientes** | Variáveis `{{nome}}` e autenticação herdável por coleção |
| **Respostas** | Preview, JSON com sintaxe, Raw, Headers, Cookies, busca, zoom, cópia, download e tela cheia |
| **Histórico** | Registro local das execuções |
| **Importação** | Postman v2.1, cURL, OpenAPI e formato nativo Apexios |
| **Exportação** | Coleções no formato Apexios (`.apexios.json`) |
| **Mocks** | Servidor HTTP local com rotas configuráveis (ambiente Tauri) |
| **Aparência** | Temas claro/escuro e tipografia ajustável |

## Visualização de JSON

![Resposta JSON formatada no Apexios](docs/screenshots/response-json.png)

## Privacidade

O Apexios foi projetado para **privacidade por padrão**: o produto não exige cadastro, login ou conta na nuvem para funcionar.

### O que coletamos

**Nada.** O Apexios **não** coleta telemetria, analytics, dados de uso, endereço IP, identificadores de dispositivo nem conteúdo das suas requisições para servidores nossos.

### Onde seus dados ficam

- Workspaces, coleções, ambientes, histórico, mocks e preferências ficam **apenas no armazenamento local** do aplicativo (WebView / `localStorage` do Tauri).
- Credenciais, tokens, cookies e bodies que você salvar em coleções ou ambientes permanecem **no seu disco**, sob o controle do sistema operacional e da conta de usuário da máquina.
- Requisições HTTP vão **direto** do seu computador para o destino que você informar (ou para `127.0.0.1` no caso de mocks locais). Não há proxy Apexios intermediando o tráfego.

### Compartilhamento

- Exportações (coleções, capturas, arquivos `.apexios.json`) são geradas **por você**. Quem recebe o arquivo passa a ter acesso ao que estiver nele — inclusive segredos se você os tiver incluído.
- O repositório e os instaladores oficiais **não** enviam seus dados de workspace para terceiros.

### Apagamento

- Você pode limpar dados locais pelas configurações do aplicativo.
- Dados apagados dessa forma **podem não ser recuperáveis**. Faça exportações antes de resetar, se precisar de backup.

### Responsabilidade do usuário

Você é responsável por:

- não incluir segredos em arquivos que serão versionados ou compartilhados;
- cumprir leis e políticas aplicáveis aos dados e APIs que testa (LGPD, contratos, NDA, etc.);
- proteger o acesso físico e lógico à máquina onde o Apexios está instalado.

## Segurança

### Modelo de confiança

O Apexios é um **cliente HTTP de confiança total no usuário**: ele envia exatamente o que você configurar (URL, headers, body, autenticação). Trate-o como ferramenta de desenvolvimento, não como gateway corporativo com DLP ou auditoria centralizada.

### Controles do aplicativo

- Execução em processo desktop nativo (Tauri), com permissões declaradas em `src-tauri/capabilities`.
- Persistência local; sem backend Apexios para login ou sincronização.
- Diálogos internos para confirmações sensíveis (evitar prompts nativos do sistema quando possível).
- Validação básica de URL (`http://` / `https://`) antes do envio.
- Mocks escutam em endereço local (`127.0.0.1`); não exponha portas à rede sem entender o risco.

### Boas práticas recomendadas

1. **Não compartilhe** exports com tokens, senhas, cookies de sessão ou chaves de API.
2. Use ambientes separados (dev / staging / prod) e revise variáveis antes de executar.
3. Prefira HTTPS em APIs remotas; HTTP só quando o destino e a rede forem confiáveis.
4. Mantenha o sistema operacional, WebView2 (Windows) e o Apexios atualizados.
5. Evite versionar arquivos `.env` ou dumps de coleção com segredos (já há ignore de `.env` no Git).
6. Em ambientes corporativos, alinhe o uso com as políticas de segurança da organização.

### Limitações conhecidas

- O aplicativo **não** substitui um cofre de senhas (password manager) nem criptografa o banco local com senha mestra.
- Qualquer pessoa com acesso à sua sessão no sistema operacional pode, em princípio, ler dados locais do app.
- Requisições para hosts maliciosos ou vulneráveis são responsabilidade de quem as dispara.
- Servidores mock locais respondem conforme as rotas que você definir; não use-os como serviço público sem endurecimento adicional.

### Divulgação responsável

Se encontrar uma vulnerabilidade no Apexios, abra uma [issue](https://github.com/ubyss/Apexios/issues) **sem** publicar exploits públicos detalhados até haver correção, ou contate o mantenedor do repositório.

## Uso comercial

O Apexios é distribuído sob a licença **MIT** (ver [LICENSE](LICENSE)).

### O que é permitido

Sem necessidade de autorização adicional do projeto, você pode:

- usar o Apexios em **atividades comerciais**, freelances, consultorias e empresas;
- instalar em estações de trabalho de times de desenvolvimento, QA e suporte;
- **modificar**, **redistribuir** e **incorporar** o código em produtos internos ou externos, desde que a licença MIT e o aviso de copyright sejam preservados conforme a LICENSE;
- vender serviços, treinamentos ou suporte **em torno** do Apexios (o software em si continua sob MIT).

### O que não está incluso

- **Sem garantia**: o software é fornecido “como está”, sem garantias de adequação a um fim específico, disponibilidade ou ausência de defeitos.
- **Sem SLA** oficial, suporte comercial obrigatório ou certificado de conformidade (SOC 2, ISO, etc.) oferecido por este repositório.
- **Sem endosso**: o uso do nome “Apexios” em marketing de produtos derivados deve ser claro o suficiente para não sugerir afiliação oficial inexistente.
- Você permanece responsável por licenças de terceiros, APIs testadas e conformidade legal do seu negócio.

### Resumo prático

| Uso | Permitido? |
| --- | --- |
| Uso interno na empresa | Sim |
| Uso em projetos de clientes | Sim |
| Redistribuir o binário / código | Sim (com aviso MIT) |
| Cobrar por instalação ou suporte | Sim |
| Exigir que o projeto Apexios suporte seu caso | Não |
| Remover o aviso de copyright/MIT ao redistribuir | Não |

Para o texto legal completo, consulte o arquivo [LICENSE](LICENSE).

## Instalação para desenvolvimento

### Requisitos

- [Node.js](https://nodejs.org/) 20 ou superior
- [Rust](https://www.rust-lang.org/tools/install) com toolchain estável
- Pré-requisitos do [Tauri 2](https://v2.tauri.app/start/prerequisites/)
- No Windows: Microsoft Edge WebView2 e ferramentas de compilação C++ do Visual Studio

### Executar

```bash
git clone https://github.com/ubyss/Apexios.git
cd Apexios
npm install
npm run dev:tauri
```

Somente a interface no navegador (sem recursos nativos completos):

```bash
npm run dev
```

Algumas funções (HTTP pelo plugin Tauri, janela nativa, mocks) dependem do ambiente Tauri.

## Gerar um instalador

```bash
npm install
npm run tauri build
```

Artefatos em `src-tauri/target/release/bundle`.

### Publicar uma versão no GitHub

Atualize a versão em `package.json` e `src-tauri/tauri.conf.json`, crie uma tag correspondente e envie-a para o GitHub:

```bash
git tag v0.1.0
git push origin v0.1.0
```

O workflow do GitHub Actions compila os instaladores para cada sistema e os anexa automaticamente à release. Também é possível iniciar o workflow manualmente na aba **Actions** do repositório.

## Scripts

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Interface com Vite |
| `npm run dev:tauri` | App desktop em desenvolvimento |
| `npm run build` | Typecheck + build da interface |
| `npm run tauri build` | App e instaladores |
| `npm run preview` | Preview da interface compilada |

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
├── permissions/     # Permissões customizadas (ex.: mock server)
├── src/             # Runtime nativo em Rust
└── tauri.conf.json  # Janela e bundle
```

## Importação

Use a tela **Importar**. Após importar, revise URLs, variáveis e credenciais antes de executar.

## Tecnologias

- React 18 · TypeScript · Vite · Tauri 2 · Rust · Lucide Icons

## Contribuição

1. Faça um fork.
2. Crie uma branch.
3. Commits objetivos.
4. Abra um Pull Request com contexto (e capturas se a UI mudar).

## Licença

Distribuído sob a licença [MIT](LICENSE).
