# Galeria BBA137

Atualizada em 15/12/2026 com material oficial fornecido pela B&B.

- Áreas comuns e fachada: https://drive.google.com/drive/folders/1CVFpWSBa8bVlSIkRSKxIbMrFE12gCZgy
- Corte lateral e interiores dos duplex: material do book aprovado anteriormente, páginas 33–39.
- Os 15 arquivos em `public/belle-mont/galeria` complementam a fachada e as duas plantas existentes. São perspectivas ilustrativas; não representam fotografias de obra entregue nem mobiliário incluído.
- Exportação JPEG com proporção preservada, sem recorte, até 1800 × 1600 e qualidade 85. Os originais não foram sobrescritos.
- A exibição e a ordem são administradas em `PropertyImage`, somente para BBA137 (id 277). A capa existente é mantida.

## Correção das miniaturas

O CRM usa `/_next/image` explicitamente. Os endereços absolutos já cadastrados sob `/belle-mont/` retornavam HTTP 400 porque o domínio do próprio portal não constava em `remotePatterns`.

Foi permitida somente a origem HTTPS `www.bbconsultoriaimoveis.com.br`, sem porta alternativa ou parâmetros, sob `/belle-mont/**`. As demais regras e a configuração global `unoptimized` permanecem iguais.

## Validação

- Correspondência da configuração: fachada e galeria permitidas; caminho administrativo e domínio externo rejeitados.
- Revisão visual dos 15 arquivos preparados e conferência de dimensões/formato.
- Após publicação: verificar os originais e miniaturas HTTP 200, galeria pública e cadastro; conferir que os demais dados do imóvel permanecem iguais.
