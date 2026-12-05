import { EMPTY, of } from 'rxjs';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MatDialog } from '@angular/material/dialog';
import { Store } from '@ngrx/store';
import { DateAdapter } from '@angular/material/core';
import { TranslateService } from '@ngx-translate/core';
import { DateService } from '../../../core/date/date.service';
import { GlobalTrackingIntervalService } from '../../../core/global-tracking-interval/global-tracking-interval.service';
import { LayoutService } from '../../../core-ui/layout/layout.service';
import { GlobalConfigService } from '../../config/global-config.service';
import { ProjectService } from '../../project/project.service';
import { TaskRepeatCfgService } from '../../task-repeat-cfg/task-repeat-cfg.service';
import { TaskAttachmentService } from '../task-attachment/task-attachment.service';
import { TaskFocusService } from '../task-focus.service';
import { DEFAULT_TASK, TaskWithSubTasks } from '../task.model';
import { TaskService } from '../task.service';
import { WorkContextService } from '../../work-context/work-context.service';
import { TaskComponent } from './task.component';
import { SnackService } from '../../../core/snack/snack.service';
import { LocaleDatePipe } from '../../../ui/pipes/locale-date.pipe';
import { PlannerService } from '../../planner/planner.service';
import { AddSubtaskInputService } from '../add-subtask-input/add-subtask-input.service';
import { TaskDuplicateService } from '../task-duplicate.service';
import { TaskMultiSelectService } from '../task-multi-select.service';
import { AddSubtaskInputComponent } from '../add-subtask-input/add-subtask-input.component';
import { TaskListComponent } from '../task-list/task-list.component';
import { DialogDeadlineComponent } from '../dialog-deadline/dialog-deadline.component';

/**
 * The task row is the list's hot path and must stay compact: sub-tasks moved to
 * the detail panel, and the deadline shows as a flag without a date badge.
 * Both are absence specs, so they run against the real row template.
 */
describe('TaskComponent row anatomy', () => {
  let taskServiceSpy: jasmine.SpyObj<TaskService>;

  const baseTask = (): TaskWithSubTasks =>
    ({
      ...DEFAULT_TASK,
      id: 'top-1',
      title: 'Row',
      subTasks: [],
      subTaskIds: [],
      tagIds: [],
    }) as unknown as TaskWithSubTasks;

  const makeSubTasks = (): TaskWithSubTasks[] =>
    [
      { ...DEFAULT_TASK, id: 'child-1', title: 'a', isDone: true, subTasks: [] },
      { ...DEFAULT_TASK, id: 'child-2', title: 'b', isDone: false, subTasks: [] },
    ] as unknown as TaskWithSubTasks[];

  beforeEach(async () => {
    taskServiceSpy = jasmine.createSpyObj<TaskService>(
      'TaskService',
      [
        'update',
        'remove',
        'addSubTaskTo',
        'setSelectedId',
        'showSubTasks',
        'toggleDoneWithAnimation',
        'moveUp',
        'moveDown',
        'moveToTop',
        'moveToBottom',
        'setCurrentId',
        'pauseCurrent',
        'getByIdWithSubTaskData$',
        'focusTaskById',
        'scheduleTask',
        'markIssueUpdatesAsRead',
      ],
      {
        currentTaskId: signal<string | null>(null),
        selectedTaskId: signal<string | null>(null),
        todayListSet: signal<Set<string>>(new Set<string>()),
        timeConflictTaskIds: signal<Set<string>>(new Set<string>()),
      },
    );
    taskServiceSpy.getByIdWithSubTaskData$.and.callFake((id: string) =>
      of({ ...DEFAULT_TASK, id, subTasks: [] } as unknown as TaskWithSubTasks),
    );

    const storeSpy = jasmine.createSpyObj<Store>('Store', ['dispatch', 'select', 'pipe']);
    storeSpy.select.and.returnValue(of(new Set<string>()));
    storeSpy.pipe.and.returnValue(of(new Set<string>()));

    await TestBed.configureTestingModule({
      imports: [TaskComponent],
      providers: [
        {
          provide: TaskMultiSelectService,
          useValue: {
            selectedIds: signal(new Set<string>()),
            anchorId: signal(null),
            count: signal(0),
            isActive: signal(false),
            menuOpenRequest: signal(null),
            has: () => false,
            toggle: () => {},
            selectRange: () => {},
            remove: () => {},
            removeWhenUnrendered: () => {},
            clear: () => {},
            requestMenuOpen: () => {},
            isBulkFeedbackSuppressed: signal(false),
            isSelecting: signal(false),
            isTouchSelectionMode: signal(false),
          },
        },
        { provide: TaskService, useValue: taskServiceSpy },
        {
          provide: TaskDuplicateService,
          useValue: jasmine.createSpyObj('TaskDuplicateService', ['duplicate']),
        },
        {
          provide: TaskRepeatCfgService,
          useValue: jasmine.createSpyObj('TaskRepeatCfgService', [
            'getTaskRepeatCfgById$',
            'updateTaskRepeatCfg',
          ]),
        },
        {
          provide: MatDialog,
          useValue: jasmine.createSpyObj('MatDialog', ['open']),
        },
        {
          provide: GlobalConfigService,
          useValue: {
            cfg: () => ({ keyboard: {}, tasks: {}, reminder: {} }),
            localization: () => ({ dateTimeLocale: undefined }),
            tasks: () => ({}),
            misc: () => ({}),
          },
        },
        {
          provide: TaskAttachmentService,
          useValue: jasmine.createSpyObj('TaskAttachmentService', [
            'createFromDrop',
            'addAttachment',
          ]),
        },
        { provide: Store, useValue: storeSpy },
        {
          provide: SnackService,
          useValue: jasmine.createSpyObj('SnackService', ['open']),
        },
        {
          provide: TranslateService,
          useValue: {
            instant: (key: string) => key,
            get: (key: string) => of(key),
            onLangChange: EMPTY,
            onFallbackLangChange: EMPTY,
            onTranslationChange: EMPTY,
            onDefaultLangChange: EMPTY,
            currentLang: 'en',
            defaultLang: 'en',
            getParsedResult: () => '',
            translate: () => of(''),
            stream: () => EMPTY,
            getStreamOnTranslationChange: () => EMPTY,
          },
        },
        {
          provide: LocaleDatePipe,
          useValue: jasmine.createSpyObj('LocaleDatePipe', ['transform']),
        },
        {
          provide: PlannerService,
          useValue: jasmine.createSpyObj('PlannerService', ['getSnackExtraStr']),
        },
        {
          provide: ProjectService,
          useValue: {
            getProjectsWithoutIdInTreeOrder$: () => of([]),
            getByIdOnce$: () => of(null),
          },
        },
        {
          provide: TaskFocusService,
          useValue: {
            focusedTaskId: signal<string | null>(null),
            lastFocusedTaskComponent: signal<unknown | null>(null),
          },
        },
        {
          provide: AddSubtaskInputService,
          useValue: {
            openRequest: signal(null),
            consume: () => {},
            requestOpen: () => {},
          },
        },
        {
          provide: DateService,
          useValue: {
            isToday: () => false,
            getLogicalTodayDate: () => new Date(),
            getStartOfNextDayDiffMs: () => 0,
          },
        },
        {
          provide: GlobalTrackingIntervalService,
          useValue: {
            todayDateStr: signal('2026-05-05'),
            clockTimestamp: signal(new Date(2026, 4, 5, 12).getTime()),
            clockMinute: signal(Math.floor(new Date(2026, 4, 5, 12).getTime() / 60000)),
          },
        },
        {
          provide: LayoutService,
          useValue: { isXs: signal(false) },
        },
        {
          provide: WorkContextService,
          useValue: {
            isTodayList: signal(false),
            isTodayListSignal: signal(false),
            activeWorkContext$: of({ isEnableBacklog: false }),
          },
        },
        {
          provide: DateAdapter,
          useValue: jasmine.createSpyObj('DateAdapter', [
            'getFirstDayOfWeek',
            'getDayOfWeek',
          ]),
        },
      ],
    }).compileComponents();
  });

  const renderRow = (task: TaskWithSubTasks): HTMLElement => {
    const fixture = TestBed.createComponent(TaskComponent);
    fixture.componentRef.setInput('task', task);
    fixture.componentRef.setInput('isInSubTaskList', true);
    fixture.componentRef.setInput('isBacklog', false);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('does not render a sub-task block even when the task has sub-tasks', () => {
    const host = renderRow({
      ...baseTask(),
      subTasks: makeSubTasks(),
      subTaskIds: ['child-1', 'child-2'],
    });

    expect(host.querySelector('.toggle-sub-tasks-btn')).toBeNull();
    expect(host.querySelector('.sub-tasks')).toBeNull();
    expect(host.querySelector('.sub-task-progress-badge')).toBeNull();
  });

  it('keeps the sub-task components out of the row', () => {
    const fixture = TestBed.createComponent(TaskComponent);
    fixture.componentRef.setInput('task', {
      ...baseTask(),
      subTasks: makeSubTasks(),
    });
    fixture.detectChanges();

    const debugEl = fixture.debugElement;
    expect(debugEl.query(By.directive(TaskListComponent))).toBeNull();
    expect(debugEl.query(By.directive(AddSubtaskInputComponent))).toBeNull();
  });

  it('renders the deadline as a flag without a date badge', () => {
    const fixture = TestBed.createComponent(TaskComponent);
    fixture.componentRef.setInput('task', { ...baseTask(), deadlineDay: '2026-05-01' });
    fixture.detectChanges();

    const deadlineBtn = (fixture.nativeElement as HTMLElement).querySelector(
      '.deadline-btn',
    );
    expect(deadlineBtn).not.toBeNull();
    expect(deadlineBtn!.querySelector('mat-icon')!.textContent).toContain('flag');
    expect(deadlineBtn!.querySelector('.time-badge')).toBeNull();
  });

  it('opens the deadline dialog from the flag', () => {
    const matDialog = TestBed.inject(MatDialog) as jasmine.SpyObj<MatDialog>;
    matDialog.open.and.returnValue({
      afterClosed: () => of(undefined),
    } as ReturnType<MatDialog['open']>);
    const fixture = TestBed.createComponent(TaskComponent);
    fixture.componentRef.setInput('task', { ...baseTask(), deadlineDay: '2026-05-01' });
    fixture.detectChanges();
    const deadlineBtn = (fixture.nativeElement as HTMLElement).querySelector(
      '.deadline-btn',
    ) as HTMLButtonElement;
    deadlineBtn.click();

    expect(matDialog.open).toHaveBeenCalledWith(
      DialogDeadlineComponent,
      jasmine.objectContaining({ data: { task: jasmine.anything() } }),
    );
  });

  it('keeps the planned-date indicator next to the deadline flag', () => {
    const fixture = TestBed.createComponent(TaskComponent);
    fixture.componentRef.setInput('task', {
      ...baseTask(),
      dueDay: '2026-05-05',
      deadlineDay: '2026-05-09',
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.schedule-btn')).not.toBeNull();
    expect(host.querySelector('.deadline-btn')).not.toBeNull();
  });

  // Task 4.3 of the change: the row must not grow because of sub-tasks. The
  // row legitimately swaps its own estimate for the summed sub-task time
  // (task.component.html), and under 600px those two displays differ by a
  // separator line — so this compares like with like: both rows carry an
  // estimate, and the parent's sub-tasks add up to zero time (DEFAULT_TASK has
  // an empty timeSpentOnDay), which hides its time line. Measured on the row's
  // own wrapper: the host box also carries list chrome (separator, row gap,
  // sticky padding) that is not the row's content.
  it('gives a task with and without sub-tasks the same row height', () => {
    const ESTIMATE = 30 * 60 * 1000;
    const rowHeight = (task: TaskWithSubTasks): number => {
      const fixture = TestBed.createComponent(TaskComponent);
      fixture.componentRef.setInput('task', task);
      fixture.detectChanges();
      (fixture.nativeElement as HTMLElement).style.width = '390px';
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement)
        .querySelector('.inner-wrapper')!
        .getBoundingClientRect().height;
    };

    const emptyHeight = rowHeight({ ...baseTask(), timeEstimate: ESTIMATE });
    const parentHeight = rowHeight({
      ...baseTask(),
      id: 'top-2',
      timeEstimate: ESTIMATE,
      subTasks: makeSubTasks(),
      subTaskIds: ['child-1', 'child-2'],
    });

    // One spacing step tolerance, per the spec ("расхождение не больше 4px").
    expect(Math.abs(emptyHeight - parentHeight)).toBeLessThanOrEqual(4);
  });
});
