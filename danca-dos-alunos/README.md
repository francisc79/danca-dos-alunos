# Dança dos Alunos — versão 1.0

Aplicativo local para cadastrar apresentações, alunos e músicas, e reproduzir a faixa associada ao aluno selecionado.

## Requisitos

- Node.js 20 ou superior (recomendado).
- npm.
- Navegador moderno (Chrome/Edge no computador; Chrome no Android).

## Instalação

1. Extraia o ZIP.
2. Abra a pasta `danca-dos-alunos` no VSCodium ou Antigravity.
3. Abra o terminal nessa pasta.
4. Execute:

```bash
npm install
npm run dev
```

5. Abra o endereço mostrado pelo Vite, normalmente `http://localhost:5173`.

## Gerar versão de produção

```bash
npm run build
npm run preview
```

Os arquivos finais serão gerados em `dist/`.

## Uso no celular Android

Para instalar como PWA, publique a pasta `dist` em uma hospedagem HTTPS (por exemplo, Vercel) e abra o endereço no Chrome Android. Use o menu do Chrome > **Instalar aplicativo** ou **Adicionar à tela inicial**.

Depois da primeira carga, o service worker permite abrir a interface offline. As apresentações e músicas são guardadas no IndexedDB do navegador.

## Caixa de som Bluetooth

1. Pareie a caixa de som com o Android nas configurações Bluetooth.
2. Confirme que o Android está usando a caixa como saída de mídia.
3. Abra o Dança dos Alunos e toque no nome de um aluno.

O app usa a saída de áudio padrão do sistema. Não precisa implementar Bluetooth no JavaScript.

## Armazenamento e backup

- Os dados são locais ao perfil do navegador e ao dispositivo.
- Exportar backup gera um ZIP com banco de dados e arquivos de áudio.
- Restaurar backup substitui os dados locais atuais.
- Não limpe os dados do navegador sem antes exportar um backup.
- O navegador pode impor limites de armazenamento; mantenha os arquivos de áudio em tamanho razoável.

## Observações importantes

- A reprodução é iniciada por uma ação da professora, respeitando as políticas de autoplay do navegador.
- O formato MP3 é o mais recomendado para compatibilidade.
- A qualidade e latência do áudio Bluetooth dependem do celular e da caixa de som.
- Para uso offline confiável, a PWA precisa ser aberta online pelo menos uma vez após a publicação.
- Este projeto não envia músicas para servidores.

## Estrutura

- `src/components`: componentes visuais.
- `src/hooks`: lógica de reprodução.
- `src/pages`: reservado para expansão das páginas.
- `src/services`: banco local, áudio e backup.
- `src/types`: tipos TypeScript.
- `src/styles.css`: identidade visual responsiva.
