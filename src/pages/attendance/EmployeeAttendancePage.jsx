import { useCallback, useEffect, useState } from 'react';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import SearchableSelect from '../../components/ui/SearchableSelect.jsx';
import UserAttendanceCalendar from '../../components/admin/UserAttendanceCalendar.jsx';
import { fetchMyAttendance } from '../../services/attendanceService.js';
import { applyLeave } from '../../services/leaveService.js';
import MyLeaveRequests, {
  LEAVE_TYPES,
  validateLeaveForm,
} from '../../components/attendance/MyLeaveRequests.jsx';
import { toast } from '../../lib/toastStore.js';
import { getApiErrorMessage } from '../../utils/userValidation.js';
import useAuth from '../../hooks/useAuth.js';
import { ROLE_LABELS, ROLES } from '../../utils/constants.js';

function EmployeeAttendancePage() {
  const { user } = useAuth();
  const isBranchAdmin = user?.role === ROLES.BRANCH_ADMIN;
  const [month, setMonth] = useState(() => new Date());
  const [records, setRecords] = useState([]);
  const [loadingAttendance, setLoadingAttendance] = useState(true);
  const [leaveReloadKey, setLeaveReloadKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    type: 'casual',
    startDate: '',
    endDate: '',
    reason: '',
  });

  const loadAttendance = useCallback(async () => {
    setLoadingAttendance(true);
    try {
      const { data } = await fetchMyAttendance({
        year: month.getFullYear(),
        month: month.getMonth() + 1,
      });
      setRecords(data.data.records || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load attendance'));
      setRecords([]);
    } finally {
      setLoadingAttendance(false);
    }
  }, [month]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const handleApply = async (e) => {
    e.preventDefault();
    const problem = validateLeaveForm(form);
    if (problem) {
      toast.error(problem);
      return;
    }
    setSubmitting(true);
    try {
      await applyLeave(form);
      toast.success('Leave request sent for approval');
      setForm({ type: 'casual', startDate: '', endDate: '', reason: '' });
      setLeaveReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not submit leave request'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-fade-up opacity-0-start space-y-stellar-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-stellar-text">Attendance & leave</h1>
        <p className="mt-stellar-1 text-sm text-stellar-text-muted">
          {isBranchAdmin
            ? 'Punch in from your dashboard; view history and apply for leave here.'
            : 'Punch in from your dashboard; view history and apply for leave here.'}
        </p>
      </div>

      <Card>
        <Card.Header>
          <Card.Title>Attendance calendar</Card.Title>
          <Card.Description>Punch in/out times and breaks from the dashboard clock.</Card.Description>
        </Card.Header>
        <Card.Content>
          <UserAttendanceCalendar
            month={month}
            records={records}
            onMonthChange={setMonth}
            loading={loadingAttendance}
          />
        </Card.Content>
      </Card>

      <div className="grid gap-stellar-6 lg:grid-cols-2">
        <Card>
          <Card.Header>
            <Card.Title>Apply for leave</Card.Title>
          </Card.Header>
          <Card.Content>
            <form onSubmit={handleApply} className="space-y-stellar-4">
              <SearchableSelect
                id="leave-type"
                label="Type"
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                options={LEAVE_TYPES}
              />
              <Input
                label="From"
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                required
              />
              <Input
                label="To"
                type="date"
                value={form.endDate}
                onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                required
              />
              <div className="form-group">
                <label htmlFor="leave-reason" className="form-label">
                  Reason
                </label>
                <textarea
                  id="leave-reason"
                  className="input min-h-[88px] w-full"
                  value={form.reason}
                  onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
                  required
                />
              </div>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Submit request'}
              </Button>
            </form>
          </Card.Content>
        </Card>

        <MyLeaveRequests reloadKey={leaveReloadKey} />
      </div>
    </div>
  );
}

export default EmployeeAttendancePage;
