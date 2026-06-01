# SPEC.md

## Projeto

Jogo de gerenciamento de futebol estilo Brasfoot + Football Manager.

O foco do projeto é:
- temporadas rápidas
- profundidade estratégica acessível
- interface moderna
- jogo offline-first
- alto fator replay
- baixo microgerenciamento

O jogo deve funcionar localmente utilizando IndexedDB e sincronizar saves opcionalmente através de uma API Laravel.

---

# Objetivos do Produto

## Objetivos principais

Criar um jogo de gerenciamento de futebol que:
- seja rápido de jogar
- tenha profundidade suficiente para gerar estratégia real
- funcione offline
- tenha interface inspirada no Football Manager
- possua simplicidade semelhante ao Brasfoot
- suporte futebol masculino e feminino
- permita múltiplos estilos de carreira

---

# Escopo Principal

## Modos de Carreira

### Técnico
Controle:
- escalação
- táticas
- treinamentos
- substituições
- pedidos de contratação

### Diretor de Futebol
Controle:
- contratações
- vendas
- contratos
- scout
- comissão técnica
- planejamento esportivo

### Manager
Controle total do clube.

---

# Funcionalidades Principais

## Save e Load

### Requisitos
- salvar automaticamente
- múltiplos saves
- cada save isolado em um banco IndexedDB próprio (um database por save)
- exportação/importação
- snapshots de temporada
- compatibilidade entre versões
- sincronização opcional via nuvem

### Armazenamento
Frontend:
- IndexedDB
- DexieJS
  - Um database por save: o nome do banco inclui o identificador do save
    - Convenção sugerida: `ElevenSimulation__<saveId>`
    - Toda leitura/escrita acontece no banco do save selecionado na UI

Backend:
- Laravel API
- PostgreSQL

---

# Sistema de Jogadores

## Estrutura

Cada jogador deve possuir:
- nome
- idade
- gênero
- nacionalidade
- pé dominante
- posições múltiplas
- atributos simplificados
- atributos ocultos
- moral
- condição física
- potencial
- histórico

---

# Atributos

## Atributos visíveis
Máximo: 6-8 atributos.

Exemplo:
- Finalização
- Passe
- Marcação
- Velocidade
- Físico
- Técnica
- Reflexos

## Atributos ocultos
- Consistência
- Jogos grandes
- Potencial

---

# Sistema de Posições

Jogadores podem atuar em múltiplas posições.

Exemplo:

```json
{
  "positions": [
    {
      "code": "ST",
      "familiarity": 100
    },
    {
      "code": "RW",
      "familiarity": 72
    }
  ]
}
```

---

# Sistema Tático

## Formações iniciais
- 4-4-2
- 4-3-3
- 3-5-2
- 5-4-1

## Estilos
- Ofensivo
- Equilibrado
- Defensivo

## Instruções
- Pressão alta
- Bola longa
- Posse de bola
- Contra-ataque
- Linha defensiva alta
- Linha defensiva baixa

## Interface

O sistema tático deve possuir:
- campinho gráfico
- drag-and-drop
- posicionamento visual
- feedback visual tático

---

# Sistema de Partidas

## Filosofia

As partidas devem:
- ser rápidas
- gerar emoção
- apresentar informações úteis
- permitir leitura tática clara

## Interface

Formato:
- narração textual
  OU
- bolinhas animadas

## Informações em tempo real
- posse de bola
- finalizações
- cartões
- xG simplificado (opcional)
- desempenho tático

## Destaques táticos
Exemplos:
- "Seu time domina as laterais"
- "A pressão alta está funcionando"
- "A linha defensiva está exposta"

---

# Sistema Financeiro

## Receitas
- bilheteria
- televisão
- premiações
- patrocinadores
- naming rights
- venda de jogadores

## Patrocínios
Tipos:
- master
- manga
- material esportivo
- regional
- naming rights

## Despesas
- salários
- bônus
- luvas
- manutenção
- dívidas

## Objetivo
Finanças realistas, porém simplificadas.

---

# Sistema de Transferências

## Funcionalidades
- compra
- venda
- empréstimo
- opção de compra
- cláusulas
- parcelamentos

## Negociação
O jogador pode:
- aceitar
- recusar
- contrapropor

---

# Sistema de Scout

## Objetivo
Descoberta simples de talentos.

## Funcionalidades
- relatórios automáticos
- categorias de base
- descoberta regional
- potencial oculto

---

# Sistema de Treinamento

Treinamento semanal por foco:
- físico
- técnico
- tático
- descanso

Sem treinamento individual complexo.

---

# Sistema de Moral

Sistema simplificado.

Fatores:
- vitórias recentes
- salários em dia
- elogios/críticas

---

# Sistema de Clubes

Cada clube deve possuir:
- reputação
- torcida
- finanças
- identidade tática
- estádio
- diretoria
- comissão técnica
- categorias de base

---

# Sistema de Competições

Competições configuráveis.

Tipos:
- liga
- copa
- continental

Regras configuráveis:
- número de equipes
- calendário
- janelas de transferência
- limite estrangeiros
- inscrições

---

# Futebol Feminino

O sistema deve suportar:
- clubes femininos
- competições femininas
- atletas femininas
- saves mistos

O motor deve ser unificado.

---

# Interface

## Inspiração
Football Manager.

## Estrutura principal
- Inbox
- Elenco
- Táticas
- Transferências
- Staff
- Finanças
- Competições
- Histórico
- Configurações

---

# Inbox

A tela principal deve possuir:
- resultados
- notícias
- propostas
- lesões
- relatórios
- mensagens da diretoria
- objetivos da temporada

---

# Internacionalização

Suporte completo a múltiplos idiomas.

Tecnologia:
- Vue I18n

Idiomas iniciais:
- pt-BR
- en-US
- es-ES

---

# Assets Visuais e Skin System

O projeto utiliza um sistema de skins desacoplado da lógica do jogo. Veja detalhes em [SKINS.md](./SKINS.md).

Suporte a:
- escudos
- mini faces
- uniformes
- estádios
- ícones personalizados
- temas da comunidade (skins)

Formato preferencial:
- WebP

---

# Tecnologias

## Frontend
- Vue 3
- TypeScript
- Vite
- TailwindCSS
- Pinia
- Vue Router
- DexieJS
- Vue I18n
- KonvaJS
- CSS Variables
- shadcn-vue (opcional)
- Headless UI (opcional)

## Backend
- Laravel
- PostgreSQL
- Redis
- Sanctum

---

# Arquitetura

## Estrutura Monorepo

```txt
/apps
  /frontend
  /backend-api

/packages
  /simulation-engine
  /shared-types
  /database-schema
  /localization
```

---

# Motor de Simulação

O simulation-engine deve:
- ser isolado do frontend
- não depender do Vue
- possuir testes automatizados
- ser deterministicamente reproduzível

---
