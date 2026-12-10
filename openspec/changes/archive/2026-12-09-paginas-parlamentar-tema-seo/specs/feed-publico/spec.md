# Spec Delta

## MODIFIED Requirements

### Requirement: Cartão da citação
Cada citação MUST mostrar o trecho literal entre aspas, foto, nome, partido-UF, Casa, data da
fala (com hora quando conhecida), temas e links para a fonte oficial. A foto e o nome MUST levar à
página do parlamentar, e cada tema MUST levar à página do tema.

#### Scenario: Fala da Câmara com vídeo da fala
- GIVEN uma citação da Câmara com vídeo oficial do trecho do orador
- WHEN o cartão é exibido
- THEN o link principal é "Assistir à fala" para o vídeo oficial da Câmara
- AND o vídeo da sessão completa aparece como link secundário

#### Scenario: Fala sem vídeo do trecho, com minutagem
- GIVEN uma citação sem vídeo do trecho, mas com posição conhecida no vídeo da sessão
- WHEN o cartão é exibido
- THEN o link abre o vídeo da sessão já na posição da fala e mostra a minutagem

#### Scenario: Fala do Senado
- GIVEN uma citação do Senado (sem hora nem vídeo informados pela fonte)
- WHEN o cartão é exibido
- THEN aparece só a data da fala e o link para o texto do pronunciamento

#### Scenario: Foto oficial indisponível
- GIVEN a foto oficial do parlamentar não carrega
- WHEN o cartão é exibido
- THEN aparecem as iniciais do nome no lugar da foto

#### Scenario: Ir para a página do parlamentar
- **WHEN** o visitante clica no nome ou na foto do parlamentar no cartão
- **THEN** abre a página `/parlamentar/{casa}/{id}-{nome}` desse parlamentar

#### Scenario: Ir para a página do tema
- **WHEN** o visitante clica no selo de um tema no cartão
- **THEN** abre a página `/tema/{identificador}` desse tema
