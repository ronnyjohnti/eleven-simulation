# Constituição do Projeto

Este documento define os princípios obrigatórios do projeto.

Todas as implementações devem respeitar estas regras.

---

# 1. Filosofia Principal

O jogo NÃO deve tentar competir diretamente com Football Manager.

O objetivo é:
- acessibilidade
- velocidade
- profundidade suficiente
- temporadas rápidas
- decisões significativas

A simplicidade inteligente é prioridade absoluta.

---

# 2. Offline-First é obrigatório

Todo o jogo deve funcionar sem internet.

A internet deve apenas:
- sincronizar saves
- baixar databases
- compartilhar conteúdo
- fornecer funcionalidades sociais

Nenhuma funcionalidade essencial pode depender da API.

---

# 3. Gameplay acima de realismo absoluto

Sempre priorizar:
- diversão
- clareza
- velocidade
- legibilidade

Nunca implementar complexidade apenas por realismo.

---

# 4. Complexidade deve ser opcional

Sistemas avançados devem:
- ser graduais
- ser compreensíveis
- possuir impacto claro

O jogador nunca deve precisar estudar planilhas externas.

---

# 5. Interface rápida e limpa

Toda interface deve:
- exigir poucos cliques
- possuir feedback imediato
- carregar rapidamente
- funcionar bem em desktop pequeno

A experiência deve lembrar software desktop.

---

# 6. Simulation Engine desacoplado

O simulation-engine:
- não pode depender de Vue
- não pode depender de componentes visuais
- deve ser testável isoladamente
- deve possuir comportamento determinístico

---

# 7. Dados dirigem o sistema

Clubes, jogadores, competições e regras devem ser configuráveis via dados.

Evitar lógica hardcoded.

---

# 8. Internacionalização obrigatória

Nenhum texto fixo no frontend.

Todo texto deve suportar tradução.

---

# 9. Performance é prioridade

O jogo deve:
- iniciar rapidamente
- salvar rapidamente
- avançar semanas rapidamente
- suportar grandes databases

---

# 10. Baixo microgerenciamento

Evitar:
- excesso de atributos
- excesso de sliders
- excesso de cliques
- sistemas sociais extremamente complexos

---

# 11. Transparência sistêmica

O jogador deve entender:
- por que venceu
- por que perdeu
- o impacto das táticas
- o impacto das finanças
- o impacto da moral

Sistemas obscuros devem ser evitados.

---

# 12. Táticas precisam importar

As escolhas táticas devem:
- alterar partidas
- criar identidade
- possuir trade-offs

Mas sem criar complexidade excessiva.

---

# 13. IA precisa ser coerente

Clubes devem possuir comportamento consistente.

Exemplo:
- clubes ricos gastam mais
- clubes formadores revelam jovens
- clubes pequenos vendem talentos

---

# 14. Saves devem ser resilientes

O sistema deve:
- suportar atualizações
- evitar corrupção
- possuir versionamento
- permitir rollback

---

# 15. Modding e Skin System

A arquitetura deve facilitar a customização completa do jogo sem alteração da lógica.

Requisitos obrigatórios:
- databases customizáveis via JSON/IndexedDB
- ligas e regras configuráveis
- traduções completas via i18n
- **Skin System Architecture** seguindo as diretrizes em [SKINS.md](./SKINS.md)

---

# 16. Futebol feminino é parte do projeto

O futebol feminino não deve ser tratado como expansão separada.

O sistema deve nascer preparado para ambos.

---

# 17. Temporadas rápidas

O loop principal deve ser rápido.

Meta:
- avançar semanas rapidamente
- concluir temporadas em poucas horas
- evitar telas desnecessárias

---

# 18. Toda feature deve responder:

Antes de implementar qualquer funcionalidade, responder:

1. Isso melhora o gameplay?
2. Isso adiciona decisões interessantes?
3. Isso torna o jogo mais divertido?
4. Isso respeita o ritmo rápido?
5. Isso pode ser simplificado?

Se a resposta for negativa, reconsiderar a feature.


