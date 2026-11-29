# Arquitectura — Leitor Inteligente de PDFs

## Objectivo
Disponibilizar no Menongue Educa um leitor de documentos PDF orientado ao Ensino Primário (1.ª à 6.ª classe), com perfis de aluno e professor e uma experiência híbrida.

## Componentes implementados nesta primeira etapa
- `leitor-pdf.html`: interface, selecção de classe e perfil, carregamento local do PDF e apresentação dos resultados.
- PDF.js 3.11.174 via CDN: extracção de texto e identificação do número de páginas.
- Síntese inicial extractiva: selecciona parágrafos/frases do próprio documento, sem inventar conteúdo.
- Actividades-modelo locais: perguntas de compreensão e interpretação com excertos de apoio.
- Encaminhamento opcional para `ia.html?pergunta=...`: envia uma instrução e um excerto limitado do documento à VUNONGUE IA.
- `index.html`: entrada do módulo no menu principal.
- `service-worker.js`: cache da nova página e versão de cache actualizada.

## Fluxo de dados
1. O utilizador escolhe um PDF local.
2. O navegador lê o ficheiro com PDF.js; o PDF não é carregado automaticamente para um servidor.
3. O texto extraído é organizado com marcadores de página.
4. A página produz uma síntese extractiva e actividades-modelo.
5. Se houver Internet, o utilizador pode enviar um excerto limitado à VUNONGUE IA para aprofundamento ou preparação de uma ficha.

## Limitações conhecidas
- PDF digitalizado/imagem: OCR ainda não implementado.
- A biblioteca PDF.js é carregada de CDN; a primeira utilização exige Internet. O leitor integralmente offline depende de incluir e validar a biblioteca local no pacote da aplicação.
- A síntese e as actividades locais são extractivas/modelares, não equivalem a uma compreensão semântica completa nem a uma correcção automática.
- A VUNONGUE IA actualmente instalada é um motor local com base de conhecimento e cálculo. O encaminhamento fornece contexto, mas não cria por si só um serviço de IA generativa remoto.
- Apenas um excerto limitado é enviado na pergunta para respeitar o limite actual do campo da conversa. O PDF completo não é enviado.
- Limite de ficheiro nesta versão: 40 MB.

## Próximas etapas recomendadas
1. Incluir PDF.js e worker no repositório/app e validar leitura offline no Android.
2. Adicionar OCR opcional para PDFs digitalizados, com pacote e custos de armazenamento avaliados.
3. Implementar segmentação por páginas/capítulos, pesquisa no documento e persistência local consentida (IndexedDB).
4. Criar um serviço de IA seguro, com autenticação e limites de utilização, para sínteses semânticas, perguntas fundamentadas e correcção explicada. Nunca colocar chaves secretas no JavaScript do cliente.
5. Testar PDFs reais das seis classes, documentos longos, caracteres portugueses, tabelas e fórmulas.
6. Validar pedagogicamente as actividades com professores antes de as apresentar como avaliação oficial.

## Princípios de preservação
A implementação é aditiva: cria uma página nova, acrescenta uma entrada no menu e inclui a página na cache. Não substitui as áreas existentes nem altera a lógica da VUNONGUE IA.
