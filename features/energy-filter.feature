Feature: Energy-level task filter
  As someone with limited energy today
  I want tasks above my selected energy level tucked away, with a way to peek at them
  So my board stays manageable without losing or changing any task

  Background:
    Given a fresh session

  # [#260:REQ-001] [#260:REQ-002] [#260:REQ-004] [#260:REQ-005] [#260:REQ-006] [#260:REQ-007] [#260:REQ-012] [#260:RISK-03]
  Scenario: Filtering, revealing and re-hiding across energy level changes
    Given I have added a task named "Low task" to "Now" with energy "low"
    And I have added a task named "Medium task" to "Now" with energy "medium"
    And I have added a task named "High task" to "Next" with energy "high"
    And I have added a task named "Plain task" to "Later" with no energy level
    When I select the energy level "low"
    Then the visible board tasks should be: "Low task", "Plain task"
    And the energy filter hidden count should be 2
    And the higher-energy tasks should not be revealed
    When I add a task named "Late medium" to "Next" with energy "medium"
    Then the energy filter hidden count should be 3
    When I reveal the higher-energy tasks
    Then the higher-energy tasks should be revealed
    And the visible board tasks should be: "Low task", "Medium task", "High task", "Plain task", "Late medium"
    When I select the energy level "medium"
    Then the higher-energy tasks should not be revealed
    And the energy filter hidden count should be 1
    And the visible board tasks should be: "Low task", "Medium task", "Plain task", "Late medium"
    When I reveal the higher-energy tasks
    And I select the energy level "high"
    Then the higher-energy tasks should not be revealed
    And the energy filter hidden count should be 0
    And the visible board tasks should be: "Low task", "Medium task", "High task", "Plain task", "Late medium"
    And every task should still have its original energy level and section

  # [#260:REQ-005] [#260:REQ-009]
  Scenario: Un-completing a task above the selected level returns it hidden
    Given I have added a task named "Medium task" to "Now" with energy "medium"
    And I have added a task named "Low task" to "Now" with energy "low"
    And I have completed the task "Medium task" from the board
    And I select the energy level "low"
    Then the Completed count should be 1
    And the energy filter hidden count should be 0
    When I open the Completed panel
    And I mark "Medium task" as not done from the Completed panel
    Then the task "Medium task" should be in the "Now" section of the store, not done
    And the visible board tasks should be: "Low task"
    And the energy filter hidden count should be 1
    And the Completed count should be 0
