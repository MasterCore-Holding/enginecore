# Testes da página inicial

## Verificação local

A partir da raiz, com Node.js 24, Playwright 1.62.1, Edge e axe-core 4.10.3 disponíveis, execute os comandos abaixo. O teste de navegador intercepta as requisições e usa arquivos locais.

```sh
node --check assets/home.js
node --check tests/home.cjs
node tests/home.cjs
git diff --check origin/main HEAD
```

## Resultado da revisão

| Verificação | Resultado |
| --- | --- |
| 390 × 844, 768 × 1024 e 1440 × 900 | Sem rolagem horizontal |
| Oferta | Cinco serviços e três modelos de contratação disponíveis |
| Piloto interno | Acesso pelas peças e pelo rodapé, retorno ao controle e link direto do carrossel |
| Teclado e toque | Seleção dos formatos e navegação pelas quatro imagens funcionando |
| Diálogo de vídeo | Abre a pedido, pausa com Esc e devolve o foco |
| Legendas e transcrição | Faixa de legendas carregada e texto disponível em HTML |
| Movimento reduzido | Nenhuma animação ativa no teste |
| Navegação sem JavaScript | Links e peças acessíveis |
| axe-core | Nenhuma violação nos estados testados da página inicial |

O teste automatizado usa telas emuladas. Para conferir manualmente, navegue com Tab e Enter, troque de formato, percorra as imagens com as setas e feche o vídeo com Esc. Confira a posição do foco após cada ação.

---

Córtex · 18 de dezembro de 2026
